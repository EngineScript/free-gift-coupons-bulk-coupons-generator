/**
 * Helpers for the admin script tests.
 *
 * The page markup and the script settings come from the real PHP classes
 * (render-admin-page.php), and the real assets/js/admin.js runs inside jsdom.
 * Network requests, confirm(), wp.a11y.speak(), scrolling, and jQuery's event
 * binding are replaced by recorders.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { originalFile, shareMutant } from './mutation.mjs';

const renderScript = fileURLToPath( new URL( './render-admin-page.php', import.meta.url ) );

/** Markup and settings rendered by PHP. */
export const page = JSON.parse( execFileSync( 'php', [ renderScript ], { encoding: 'utf8' } ) );

/** Location of the script under test. */
const sourceUrl = new URL( '../../assets/js/admin.js', import.meta.url );

/** The script under test, as the repository has it. */
export const source = readFileSync( originalFile( sourceUrl ), 'utf8' );

/** The script the pages run: the same text, except when Stryker has changed it. */
const runnable = readFileSync( sourceUrl, 'utf8' );

/**
 * A successful batch response.
 *
 * @param {number} count - Coupons in the batch.
 * @param {number} first - Number of the first code.
 * @return {Object} Response payload.
 */
export function okResponse( count, first = 0 ) {
	return {
		success: true,
		data: {
			generated: count,
			codes: Array.from( { length: count }, ( _, index ) => `code${ first + index }` ),
		},
	};
}

/**
 * Replace the placeholders of a configured message the way the script does.
 *
 * @param {string}       key          - Configuration key.
 * @param {Array<Array>} replacements - Placeholder and value pairs.
 * @return {string} Formatted message.
 */
export function formatted( key, replacements ) {
	let text = page.config[ key ];

	for ( const [ placeholder, value ] of replacements ) {
		text = text.replace( placeholder, String( value ) );
	}

	return text;
}

/**
 * Load the generator screen and run the admin script in it.
 *
 * @param {Object}                        options               - Options.
 * @param {Object|null}                   options.config        - Script settings; null leaves them out.
 * @param {Array}                         options.responses     - Queued responses: a payload object, a string body, an Error to throw, or a function returning a promise.
 * @param {boolean}                       options.confirmResult - What confirm() answers.
 * @param {boolean}                       options.reducedMotion - Whether the user asks for reduced motion.
 * @param {string}                        options.clipboard     - 'allow' records copied text, 'refuse' rejects it, and 'missing' leaves the Clipboard API out.
 * @param {?(document: Document) => void} options.beforeScript  - Receives the document before the script runs, to change the page.
 * @return {Promise<Object>} The window, its document, and the recorders.
 */
export async function loadPage( { config = page.config, responses = [], confirmResult = true, reducedMotion = false, clipboard = 'allow', beforeScript = null } = {} ) {
	// jsdom wraps the rendered markup in html, head, and body elements.
	const dom = new JSDOM( page.html, {
		runScripts: 'outside-only',
		url: 'https://example.test/wp-admin/admin.php?page=free-gift-bulk-coupon-generator',
	} );
	const { window } = dom;
	const requests = [];
	const spoken = [];
	const confirmations = [];
	const downloads = [];
	const revoked = [];
	const scrolls = [];
	const jqueryHandlers = [];
	const copied = [];
	const timers = [];

	window.Element.prototype.scrollIntoView = function( options ) {
		scrolls.push( { className: this.className, ...options } );
	};
	window.matchMedia = ( query ) => ( { matches: reducedMotion && query.includes( 'prefers-reduced-motion: reduce' ) } );
	// WooCommerce's enhanced select reports changes through jQuery events only.
	window.jQuery = ( element ) => ( {
		on( name, handler ) {
			jqueryHandlers.push( { element, name, handler } );
		},
	} );
	window.HTMLAnchorElement.prototype.click = function() {
		downloads.push( { download: this.getAttribute( 'download' ), href: this.getAttribute( 'href' ) } );
	};
	// Keep the text each Blob is built from, since reading a Blob back is asynchronous.
	const blobTexts = new WeakMap();
	window.Blob = class extends window.Blob {
		constructor( parts = [], options = {} ) {
			super( parts, options );
			blobTexts.set( this, parts.join( '' ) );
		}
	};
	window.URL.createObjectURL = ( blob ) => {
		downloads.push( { blobType: blob.type, blobText: blobTexts.get( blob ) } );
		return 'blob:https://example.test/codes';
	};
	window.URL.revokeObjectURL = ( url ) => revoked.push( url );
	window.confirm = ( text ) => {
		confirmations.push( text );
		return confirmResult;
	};
	window.wp = { a11y: { speak: ( text, politeness ) => spoken.push( [ politeness, text ] ) } };
	// jsdom has no Clipboard API; a browser leaves it out on pages that are not served over HTTPS.
	if ( clipboard !== 'missing' ) {
		Object.defineProperty( window.navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async ( text ) => {
					if ( clipboard === 'refuse' ) {
						throw new window.DOMException( 'Write permission denied.', 'NotAllowedError' );
					}
					copied.push( text );
				},
			},
		} );
	}
	// Long timers are recorded and run on demand, so a test need not wait for them.
	const nativeSetTimeout = window.setTimeout.bind( window );
	window.setTimeout = ( handler, delay = 0, ...args ) => {
		if ( delay < 2000 ) {
			return nativeSetTimeout( handler, delay, ...args );
		}
		timers.push( { handler, delay } );
		return timers.length;
	};
	window.clearTimeout = ( id ) => {
		if ( timers[ id - 1 ] ) {
			timers[ id - 1 ].cleared = true;
		}
	};
	window.fetch = async ( url, init ) => {
		requests.push( {
			url,
			method: init.method,
			credentials: init.credentials,
			accept: init.headers?.Accept,
			body: Object.fromEntries( init.body.entries() ),
			products: init.body.getAll( 'product_ids[]' ),
		} );

		let next = responses.shift();

		if ( typeof next === 'function' ) {
			next = await next();
		}

		if ( next instanceof Error ) {
			throw next;
		}

		return {
			status: 200,
			json: async () => ( typeof next === 'string' ? JSON.parse( next ) : next ),
		};
	};

	if ( config !== null ) {
		window.fgcbgAdminConfig = config;
	}

	await new Promise( ( resolve ) => {
		if ( window.document.readyState === 'complete' ) {
			resolve();
		} else {
			window.addEventListener( 'load', resolve, { once: true } );
		}
	} );

	beforeScript?.( window.document );
	// The file URL as its name lets coverage tools find the script, which is not imported but run here.
	shareMutant( window );
	new vm.Script( runnable, { filename: sourceUrl.href } ).runInContext( dom.getInternalVMContext() );

	const document = window.document;

	return {
		window,
		document,
		requests,
		spoken,
		confirmations,
		downloads,
		revoked,
		scrolls,
		jqueryHandlers,
		copied,
		timers,
		form: document.querySelector( '.fgcbg-form' ),
		submit: document.querySelector( '.fgcbg-form .button-primary' ),
		products: document.querySelector( '#fgcbg_product_ids' ),
		count: document.querySelector( '#number_of_coupons' ),
		prefix: document.querySelector( '#coupon_prefix' ),
		codeLength: document.querySelector( '#coupon_code_length' ),
		expiryDate: document.querySelector( '#coupon_expiry_date' ),
		copyButton: document.querySelector( '#fgcbg-copy-codes' ),
		copyStatus: document.querySelector( '#fgcbg-copy-status' ),
		codes: document.querySelector( '#fgcbg-generated-codes' ),
		close: () => window.close(),
	};
}

/**
 * Select products in the product field.
 *
 * @param {Object}        view - Value returned by loadPage().
 * @param {Array<string>} ids  - Product IDs.
 * @return {void}
 */
export function selectProducts( view, ids ) {
	for ( const id of ids ) {
		view.products.append( new view.window.Option( `Product ${ id }`, id, true, true ) );
	}
}

/**
 * Insert the container WooCommerce's enhanced select puts after the product field.
 *
 * The container is created in the browser by WooCommerce's script, so PHP does
 * not print it. The admin script only relies on its position and class name.
 *
 * @param {Object} view - Value returned by loadPage().
 * @return {HTMLElement} The container.
 */
export function enhanceProducts( view ) {
	const container = view.document.createElement( 'span' );

	container.className = 'select2 select2-container';
	view.products.after( container );

	return container;
}

/**
 * Fire a jQuery event the script bound on an element.
 *
 * @param {Object}      view    - Value returned by loadPage().
 * @param {HTMLElement} element - Element the handler was bound on.
 * @param {string}      name    - Event name.
 * @return {number} How many handlers ran.
 */
export function triggerJQuery( view, element, name ) {
	const handlers = view.jqueryHandlers.filter( ( entry ) => entry.element === element && entry.name === name );

	for ( const entry of handlers ) {
		entry.handler();
	}

	return handlers.length;
}

/**
 * Set a field's value and fire the given events, as typing or leaving the field would.
 *
 * @param {Object}        view   - Value returned by loadPage().
 * @param {HTMLElement}   field  - Field.
 * @param {string}        value  - New value.
 * @param {Array<string>} events - Event names.
 * @return {void}
 */
export function setField( view, field, value, events = [ 'input' ] ) {
	field.value = value;

	for ( const name of events ) {
		field.dispatchEvent( new view.window.Event( name, { bubbles: true } ) );
	}
}

/**
 * Submit the form the way a click on the submit button would.
 *
 * @param {Object} view - Value returned by loadPage().
 * @return {Event} The submit event.
 */
export function submitForm( view ) {
	const event = new view.window.Event( 'submit', { bubbles: true, cancelable: true } );

	view.form.dispatchEvent( event );

	return event;
}

/**
 * Move focus to nothing, as a browser does when the control that has it becomes disabled.
 *
 * jsdom leaves focus on a disabled control and refuses to blur it, so focus goes through a link.
 *
 * @param {Object} view - Value returned by loadPage().
 * @return {void}
 */
export function loseFocus( view ) {
	const link = view.document.querySelector( '.fgcbg-repo-link a' );

	link.focus();
	link.blur();
}

/**
 * Wait until a condition holds, or fail after a time limit.
 *
 * @param {() => boolean} condition - Returns true when done.
 * @param {number}        timeout   - Milliseconds.
 * @return {Promise<void>}
 */
export async function waitFor( condition, timeout = 2000 ) {
	const started = Date.now();

	while ( ! condition() ) {
		if ( Date.now() - started > timeout ) {
			throw new Error( 'Timed out waiting for the admin script.' );
		}

		await new Promise( ( resolve ) => setTimeout( resolve, 5 ) );
	}
}

/**
 * Wait until a generation run has finished.
 *
 * @param {Object} view - Value returned by loadPage().
 * @return {Promise<void>}
 */
export function waitForRun( view ) {
	return waitFor( () => ! view.form.classList.contains( 'loading' ) && ! view.submit.disabled );
}

/**
 * Texts of the notices the script has shown.
 *
 * @param {Object} view - Value returned by loadPage().
 * @param {string} type - 'error', 'success', or 'warning'.
 * @return {Array<string>} Notice texts.
 */
export function notices( view, type ) {
	return Array.from( view.document.querySelectorAll( `.fgcbg-${ type }-message` ), ( notice ) => notice.textContent );
}
