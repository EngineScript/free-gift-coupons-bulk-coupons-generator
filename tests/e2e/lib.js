/*
 * Helpers for the end-to-end tests: configuration, WP-CLI, checks, login, the generator's screen, and
 * axe. See tests/e2e/README.md for the environment variables.
 */

const AxeBuilder = require( '@axe-core/playwright' ).default;
const { spawnSync } = require( 'node:child_process' );
const fs = require( 'node:fs' );
const os = require( 'node:os' );
const path = require( 'node:path' );
const playwright = require( '@playwright/test' );

const BASE = ( process.env.E2E_BASE_URL || 'http://127.0.0.1:8896' ).replace( /\/$/, '' );
const PASS = process.env.E2E_ADMIN_PASSWORD;
const OUT = process.env.E2E_OUT || os.tmpdir();
const CONTAINER = 'fgcbg-e2e-wp';
const GENERATOR = `${ BASE }/wp-admin/admin.php?page=free-gift-bulk-coupon-generator`;

if ( ! PASS ) {
	console.error( 'Set E2E_ADMIN_PASSWORD; see tests/e2e/README.md.' );
	process.exit( 2 );
}

const state = { checks: 0, failures: 0, results: [] };

/**
 * Record one check and print it.
 *
 * @param {string}  label  What the check proves.
 * @param {boolean} ok     Whether it passed.
 * @param {unknown} detail What to print when it fails.
 */
function check( label, ok, detail ) {
	state.checks++;
	if ( ! ok ) {
		state.failures++;
	}
	const line = `${ ok ? 'PASS' : 'FAIL' } ${ label }${ ok || detail === undefined ? '' : ` :: ${ JSON.stringify( detail ).slice( 0, 1500 ) }` }`;
	state.results.push( line );
	console.log( line );
}

/**
 * Run a command in the shop's container.
 *
 * @param {...string} args Command and its arguments.
 * @return {string} Its output.
 */
function inside( ...args ) {
	const done = spawnSync( 'docker', [ 'exec', '-u', 'www-data', '-w', '/var/www/html', CONTAINER, ...args ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 } );
	if ( done.status !== 0 ) {
		throw new Error( `${ args.join( ' ' ) } failed: ${ done.stderr || done.stdout || done.error }` );
	}
	return done.stdout;
}

/**
 * Run WP-CLI in the shop.
 *
 * @param {...string} args Arguments of wp.
 * @return {string} Its output.
 */
function cli( ...args ) {
	return inside( 'wp', ...args );
}

/**
 * Read what the shop has stored; see state.php.
 *
 * @param {...string} args Arguments of state.php.
 * @return {Object} The parsed output.
 */
function stored( ...args ) {
	return JSON.parse( cli( 'eval-file', '/e2e/state.php', ...args ).trim().split( '\n' ).at( -1 ) );
}

/** IDs of the fixture's products, pages, and users. */
const ids = JSON.parse( cli( 'option', 'get', 'fgcbg_e2e_ids', '--format=json' ) );

/**
 * Open a new browser session. Reduced motion switches off the admin's animated page changes, during
 * which a click can get lost.
 *
 * @param {import('@playwright/test').Browser} browser Browser.
 * @param {Object}                             options Playwright context options.
 * @return {Promise<import('@playwright/test').BrowserContext>} The session.
 */
async function newContext( browser, options = {} ) {
	const context = await browser.newContext( { acceptDownloads: true, reducedMotion: 'reduce', viewport: { width: 1280, height: 900 }, ...options } );
	context.setDefaultTimeout( 45000 );
	return context;
}

/**
 * Log in.
 *
 * WordPress's login page moves the focus to the username 200 ms after it loads. When that happens
 * while the password is being typed, the text goes into the username field. It happens once per page,
 * so when a field does not hold its own value, both are filled in again.
 *
 * @param {import('@playwright/test').Browser} browser Browser.
 * @param {string}                             user    Login name.
 * @param {Object}                             options Playwright context options.
 * @return {Promise<{ context: Object, page: Object, errors: string[] }>} The session, a page in it, and the page's script errors.
 */
async function login( browser, user = 'admin', options = {} ) {
	const context = await newContext( browser, options );
	const page = await context.newPage();
	const errors = [];
	page.on( 'pageerror', ( error ) => errors.push( String( error ) ) );
	await page.goto( `${ BASE }/wp-login.php` );
	const fields = [ [ page.locator( '#user_login' ), user ], [ page.locator( '#user_pass' ), PASS ] ];
	for ( let attempt = 0; attempt < 3; attempt++ ) {
		for ( const [ field, value ] of fields ) {
			await field.fill( value );
		}
		const values = await Promise.all( fields.map( ( [ field ] ) => field.inputValue() ) );
		if ( values[ 0 ] === user && values[ 1 ] === PASS ) {
			await page.locator( '#wp-submit' ).click();
			await page.waitForURL( ( url ) => ! url.pathname.includes( 'wp-login.php' ) );
			return { context, page, errors };
		}
	}
	throw new Error( 'The login form did not keep the values that were filled in.' );
}

/**
 * Open the generator's screen and wait until its script and the product search are ready.
 *
 * @param {import('@playwright/test').Page} page Page.
 */
async function openGenerator( page ) {
	await page.goto( GENERATOR );
	await page.locator( '.fgcbg-form .select2-container' ).waitFor();
}

/**
 * Find a product with WooCommerce's search field and choose it.
 *
 * @param {import('@playwright/test').Page} page  The generator's screen.
 * @param {string}                          term  Text to type.
 * @param {string}                          label Text of the result to choose.
 */
async function chooseProduct( page, term, label = term ) {
	await page.locator( '.fgcbg-form .select2-container .select2-selection' ).click();
	await page.keyboard.type( term );
	await page.locator( '.select2-results__option', { hasText: label } ).first().click();
}

/**
 * Wait until the run has ended, and read what the screen shows.
 *
 * @param {import('@playwright/test').Page} page The generator's screen.
 * @return {Promise<{ codes: string[], error: string[], success: string[], warning: string[] }>} The codes and the notices.
 */
async function runResult( page ) {
	await page.waitForFunction( () => ! document.querySelector( '.fgcbg-form' ).classList.contains( 'loading' ), null, { timeout: 180000 } );
	const [ error, success, warning ] = await Promise.all( [ 'error', 'success', 'warning' ].map( ( type ) => page.locator( `.fgcbg-${ type }-message` ).allInnerTexts() ) );
	const codes = ( await page.locator( '#fgcbg-generated-codes' ).inputValue() ).split( '\n' ).filter( Boolean );
	return { codes, error, success, warning };
}

/**
 * Press "Generate" and wait until the run has ended.
 *
 * @param {import('@playwright/test').Page} page The generator's screen.
 * @return {Promise<{ codes: string[], error: string[], success: string[], warning: string[] }>} The codes and the notices.
 */
async function generate( page ) {
	await page.locator( '.fgcbg-form .button-primary' ).click();
	return runResult( page );
}

/**
 * Send a request to the generator from its screen, with the screen's nonce.
 *
 * @param {import('@playwright/test').Page} page    The generator's screen.
 * @param {string[][]}                      entries Names and values; a "nonce" replaces the screen's.
 * @return {Promise<{ status: number, body: string, data: Object, codes: string[], message: string }>} The answer.
 */
async function request( page, entries ) {
	const answer = await page.evaluate( async ( pairs ) => {
		const body = new URLSearchParams( pairs );
		body.set( 'action', 'fgcbg_generate_batch' );
		if ( ! body.has( 'nonce' ) ) {
			body.set( 'nonce', globalThis.fgcbgAdminConfig?.nonce ?? '' );
		}
		const response = await fetch( '/wp-admin/admin-ajax.php', { body, credentials: 'same-origin', method: 'POST' } );
		return { status: response.status, body: await response.text() };
	}, entries );
	let data = {};
	try {
		data = JSON.parse( answer.body )?.data ?? {};
	} catch {
		// The answer is not JSON; the check that reads it shows its text.
	}
	return { ...answer, data, codes: data.codes ?? [], message: data.message ?? '' };
}

/**
 * Create coupons with a direct request, for tests that need them and not the screen.
 *
 * @param {import('@playwright/test').Page} page     The generator's screen.
 * @param {number[]}                        products IDs of the gifts.
 * @param {number}                          count    Number of coupons.
 * @return {Promise<string[]>} The codes.
 */
async function createCodes( page, products, count = 1 ) {
	const answer = await request( page, [ ...products.map( ( id ) => [ 'product_ids[]', String( id ) ] ), [ 'batch_size', String( count ) ] ] );
	if ( answer.codes.length !== count ) {
		throw new Error( `The coupons for ${ products.join( ', ' ) } could not be created: ${ answer.body }` );
	}
	return answer.codes;
}

/**
 * Check the plugin's screen with axe-core.
 *
 * @param {import('@playwright/test').Page} page  Page to check.
 * @param {string}                          label Name of the state in the results.
 */
async function axe( page, label ) {
	// A button that is fading from off to on has weaker colors for a moment.
	await page.waitForFunction( () => document.getAnimations().every( ( animation ) => animation.playState !== 'running' ) );
	// WooCommerce's search field is its own markup.
	const result = await new AxeBuilder( { page } ).include( '#wpbody-content .wrap' ).exclude( '.select2-container' ).analyze();
	check( `axe: ${ label }`, result.violations.length === 0, result.violations.map( ( v ) => `${ v.id }: ${ v.nodes.map( ( n ) => n.target.join( ' ' ) ).join( ', ' ) }` ) );
}

/**
 * Run a test's parts in one or all browsers, then report and exit.
 *
 * A part that stops with an error counts as a failed check, and the next part still runs.
 *
 * @param {string}                                                                              name     Name of the test in its files.
 * @param {string[]}                                                                            browsers Browsers to use.
 * @param {Object<string, function(import('@playwright/test').Browser, string): Promise<void>>} parts    Parts by title.
 */
async function run( name, browsers, parts ) {
	inside( 'sh', '-c', ': > /tmp/e2e-debug.log' );
	for ( const engine of browsers ) {
		const browser = await playwright[ engine ].launch();
		for ( const [ title, part ] of Object.entries( parts ) ) {
			console.log( `\n== ${ engine }: ${ title }` );
			try {
				await part( browser, engine );
			} catch ( error ) {
				check( `${ title }: ran to the end`, false, String( error?.stack || error ) );
				const page = browser.contexts().at( -1 )?.pages().at( -1 );
				await page?.screenshot( { path: path.join( OUT, `${ name }-${ engine }-failure-${ state.failures }.png` ), fullPage: true } ).catch( () => undefined );
			}
			await Promise.all( browser.contexts().map( ( context ) => context.close() ) );
		}
		await browser.close();
	}
	const log = inside( 'sh', '-c', 'cat /tmp/e2e-debug.log' ).split( '\n' ).filter( ( line ) => /PHP (Fatal|Warning|Notice|Deprecated)/.test( line ) );
	check( 'the plugin caused no PHP error or warning', ! log.some( ( line ) => line.includes( 'free-gift-bulk-coupon-generator' ) ), log );
	console.log( `\n${ state.checks - state.failures } of ${ state.checks } checks passed.` );
	// The folder is E2E_OUT, set by whoever runs the tests, and the name is the test's own.
	// nosemgrep: javascript_pathtraversal_rule-non-literal-fs-filename, gitlab.eslint.detect-non-literal-fs-filename
	fs.writeFileSync( path.join( OUT, `${ name }-browser-results.txt` ), `${ state.results.join( '\n' ) }\n` );
	process.exit( state.failures === 0 && state.checks > 0 ? 0 : 1 );
}

module.exports = { BASE, GENERATOR, axe, check, chooseProduct, cli, createCodes, generate, ids, login, newContext, openGenerator, request, run, runResult, stored };
