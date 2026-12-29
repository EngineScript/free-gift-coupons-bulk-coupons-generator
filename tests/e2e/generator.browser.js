/*
 * The generator's screen in a real browser, with WooCommerce and Free Gift Coupons for WooCommerce:
 * its form, runs, downloads, failures, keyboard use, permissions, and what the coupons store.
 *
 *   node tests/e2e/generator.browser.js [chromium|firefox|webkit]
 *
 * See tests/e2e/README.md. Without a browser name it runs in all three.
 */

const fs = require( 'node:fs' );
const { isDeepStrictEqual } = require( 'node:util' );
const { BASE, GENERATOR, axe, check, chooseProduct, cli, createCodes, generate, ids, login, newContext, openGenerator, request, run, runResult, stored } = require( './lib.js' );

const engines = process.argv[ 2 ] ? [ process.argv[ 2 ] ] : [ 'chromium', 'firefox', 'webkit' ];
const CODE = /^[a-hj-km-np-z2-9]+$/;
const FIELDS = '#fgcbg_product_ids, #number_of_coupons, #coupon_prefix, #coupon_code_length, #coupon_expiry_date';
const ONE_MUG = [ [ 'product_ids[]', String( ids.mug ) ], [ 'batch_size', '1' ] ];

/**
 * A date as the date field writes it, some days from now in the shop's time zone.
 *
 * @param {number} days Days from today.
 * @return {string} The date as YYYY-MM-DD.
 */
function day( days ) {
	return new Intl.DateTimeFormat( 'en-CA', { timeZone: 'America/New_York' } ).format( new Date( Date.now() + ( days * 86400000 ) ) );
}

/**
 * Put a coupon's lists of gifts in one order. WooCommerce's search field decides the order of the
 * products that are chosen in it, and it means nothing.
 *
 * @param {Object} coupon Coupon as state.php prints it.
 * @return {Object} The same coupon with sorted lists.
 */
function sorted( coupon ) {
	return { ...coupon, gifts: coupon.gifts.toSorted( ( a, b ) => a[ 0 ] - b[ 0 ] ), product_ids: [ ...( coupon.product_ids || [] ) ].toSorted( ( a, b ) => a - b ) };
}

/**
 * Answer the generator's requests in the shop's place.
 *
 * @param {import('@playwright/test').Page} page   The generator's screen.
 * @param {function(Object, number): void}  answer Called with the route and the number of the request.
 */
async function intercept( page, answer ) {
	let number = 0;
	await page.route( '**/admin-ajax.php', ( route ) => {
		if ( ! ( route.request().postData() ?? '' ).includes( 'action=fgcbg_generate_batch' ) ) {
			return route.fallback();
		}
		number++;
		return answer( route, number );
	} );
}

/* The form: what it shows, what it refuses, and how it tidies up what is typed. */
async function form( browser ) {
	const { page, errors } = await login( browser );
	await openGenerator( page );
	check( 'the screen is in the WooCommerce menu', await page.locator( '#adminmenu a[href$="page=free-gift-bulk-coupon-generator"]' ).count() === 1 );
	check( 'the settings notice stays hidden', await page.locator( '#fgcbg-config-error' ).isHidden() );
	check( 'the earliest expiry date is tomorrow in the shop\'s time zone', await page.locator( '#coupon_expiry_date' ).getAttribute( 'min' ) === day( 1 ) );
	await axe( page, 'the empty form' );
	// Before a product is chosen: WooCommerce's search field takes the focus back a moment after that.
	await page.locator( '#coupon_prefix' ).pressSequentially( 'Gift-1 & more' );
	check( 'the prefix keeps eight lower-case letters and digits', await page.locator( '#coupon_prefix' ).inputValue() === 'gift1mor' );

	const refused = await generate( page );
	check( 'a missing product is reported', refused.error.join() === 'Please select at least one product.', refused );
	check( 'nothing was generated', refused.codes.length === 0 && refused.success.length === 0, refused );
	check( 'the search field is marked as invalid, visibly too', await page.locator( '#fgcbg_product_ids[aria-invalid="true"]' ).count() === 1 && await page.locator( '.select2-container.fgcbg-invalid' ).count() === 1 );
	check( 'a screen reader hears the errors', ( await page.locator( '#a11y-speak-assertive' ).textContent() ).includes( 'select at least one product' ) );
	await axe( page, 'the form with an error' );
	await chooseProduct( page, 'Gift Mug' );
	check( 'choosing a product takes the mark away', await page.locator( '[aria-invalid="true"], .fgcbg-invalid' ).count() === 0 );

	const count = page.locator( '#number_of_coupons' );
	await count.fill( '60' );
	check( 'more than 50 coupons shows a caution', ( await page.locator( '#coupon-count-warning' ).innerText() ).includes( 'may take some time' ) );
	await axe( page, 'the form with a caution' );
	await count.fill( '500' );
	check( 'more than 100 shows the limit', ( await page.locator( '#coupon-count-warning' ).innerText() ).includes( 'Maximum 100 coupons' ) );
	await count.blur();
	check( 'the count is brought down to 100', await count.inputValue() === '100' );
	const length = page.locator( '#coupon_code_length' );
	await length.fill( '3' );
	await length.blur();
	check( 'the code length is brought up to 8', await length.inputValue() === '8' );
	await length.fill( '99' );
	await length.blur();
	check( 'the code length is brought down to 24', await length.inputValue() === '24' );

	const before = stored( 'count' );
	await page.locator( '#coupon_expiry_date' ).fill( day( 0 ) );
	await page.locator( '.fgcbg-form .button-primary' ).click();
	// A browser without date rules, such as WebKit for Windows, leaves it to the plugin's script.
	const outOfRange = await page.locator( '#coupon_expiry_date' ).evaluate( ( field ) => field.validity.rangeUnderflow );
	const message = ( await page.locator( '.fgcbg-error-message' ).allInnerTexts() ).join();
	check( 'a date of today is refused before anything is sent', ( outOfRange || message.includes( 'expiry date after today' ) ) && await page.locator( '.fgcbg-form.loading' ).count() === 0, message );
	await page.locator( '#coupon_expiry_date' ).fill( '' );
	page.once( 'dialog', ( dialog ) => {
		check( 'a large run asks first', dialog.type() === 'confirm' && dialog.message().includes( 'generate 100 coupons' ), dialog.message() );
		return dialog.dismiss();
	} );
	await page.locator( '.fgcbg-form .button-primary' ).click();
	check( 'refusing it creates nothing', stored( 'count' ) === before && await page.locator( '.fgcbg-form.loading' ).count() === 0 );
	check( 'the form caused no script error', errors.length === 0, errors );
}

/* A product with a long name, on a wide and a narrow screen. */
async function longName( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	await chooseProduct( page, 'Stoneware', 'Handmade Stoneware' );
	for ( const width of [ 1280, 320 ] ) {
		await page.setViewportSize( { width, height: 900 } );
		const over = await page.evaluate( () => {
			const field = document.querySelector( '.fgcbg-form .select2-selection' ).getBoundingClientRect();
			const choice = document.querySelector( '.fgcbg-form .select2-selection__choice' );
			const text = document.createRange();
			text.selectNodeContents( choice );
			return { choice: choice.getBoundingClientRect().right - field.right, text: text.getBoundingClientRect().right - field.right };
		} );
		check( `a long product name stays inside its field at ${ width } pixels`, over.choice <= 0 && over.text <= 0, over );
		const wide = await page.locator( '.fgcbg-main-content' ).evaluate( ( card ) => {
			const edge = card.getBoundingClientRect().right;
			const root = document.documentElement;
			const outside = [ ...card.querySelectorAll( '.form-table, input, .select2-container, .description, button' ) ].filter( ( element ) => element.checkVisibility() && element.getBoundingClientRect().right > edge );
			return { outside: outside.map( ( element ) => element.id || element.className ), page: root.scrollWidth - root.clientWidth };
		} );
		check( `the form stays inside its card, and the card on the page, at ${ width } pixels`, wide.outside.length === 0 && wide.page === 0, wide );
	}
	await axe( page, 'the form on a narrow screen' );
}

/**
 * Whether the message about a run, the codes, and the last button below them share the screen.
 *
 * @return {boolean} True when all of them can be seen.
 */
function resultsInView() {
	return [ '.fgcbg-success-message', '#fgcbg-generated-codes', '#fgcbg-download-csv' ].every( ( selector ) => {
		const { bottom, top } = document.querySelector( selector ).getBoundingClientRect();
		return top >= 0 && bottom <= globalThis.innerHeight;
	} );
}

/* A run of three requests: its codes, its notices, copying, downloads, and what is stored. */
async function wholeRun( browser, engine ) {
	const { context, page, errors } = await login( browser );
	const sizes = [];
	page.on( 'request', ( sent ) => {
		if ( ( sent.postData() ?? '' ).includes( 'action=fgcbg_generate_batch' ) ) {
			sizes.push( new URLSearchParams( sent.postData() ).get( 'batch_size' ) );
		}
	} );
	await openGenerator( page );
	await chooseProduct( page, 'Gift Mug' );
	await chooseProduct( page, 'Hoodie', 'Small' );
	await page.locator( '#number_of_coupons' ).fill( '25' );
	await page.locator( '#coupon_prefix' ).fill( 'E2E' );
	await page.locator( '#coupon_expiry_date' ).fill( day( 30 ) );
	const before = stored( 'count' );
	const { codes, success, warning, error } = await generate( page );
	check( 'a run of 25 is sent as 10, 10, and 5', sizes.join() === '10,10,5', sizes );
	check( 'the screen reports success alone', success.join() === 'Coupons generated: 25. Copy or download the codes below.' && warning.length === 0 && error.length === 0, { success, warning, error } );
	check( 'it lists 25 different codes with the prefix and 12 characters', new Set( codes ).size === 25 && codes.every( ( code ) => code.length === 15 && code.startsWith( 'e2e' ) && CODE.test( code.slice( 3 ) ) ), codes );
	const bar = page.locator( '#fgcbg-progress-bar' );
	const words = page.locator( '#fgcbg-progress-text' );
	check( 'the progress bar is at 100, and its words say that the run is over', await bar.getAttribute( 'aria-valuenow' ) === '100' && await words.innerText() === 'Finished: 25 of 25', await words.innerText() );
	check( 'the message and the codes are on the screen together', await page.waitForFunction( resultsInView, null, { timeout: 5000 } ).then( () => true, () => false ) );
	await axe( page, 'the screen after a run' );

	const coupons = stored( 'coupon', ...codes );
	check( 'the shop holds those 25 coupons and no more', stored( 'count' ) === before + 25 && codes.every( ( code ) => coupons[ code ]?.status === 'publish' ) );
	const wanted = {
		type: 'free_gift', amount: 0, individual_use: true, usage_limit: 1, usage_count: 0, expires: `${ day( 30 ) } 00:00:00`,
		gifts: [ [ ids.mug, { product_id: ids.mug, variation_id: 0, quantity: 1 } ], [ ids.hoodie_small, { product_id: ids.hoodie, variation_id: ids.hoodie_small, quantity: 1 } ] ],
		free_shipping: 'no', sync_ids: [], product_ids: [ ids.mug, ids.hoodie_small ],
	};
	const wrong = codes.filter( ( code ) => Object.entries( wanted ).some( ( [ key, value ] ) => ! isDeepStrictEqual( sorted( coupons[ code ] )[ key ], value ) ) );
	check( 'every coupon has the gifts, the limits, and the expiry that were chosen', wrong.length === 0, coupons[ wrong[ 0 ] ] );
	const names = coupons[ codes[ 0 ] ].product_ids.map( ( id ) => ( id === ids.mug ? 'Gift Mug' : 'Gift Hoodie - Small' ) );
	check( 'the description names the gifts', coupons[ codes[ 0 ] ].description === `Auto-generated coupon for ${ names.join( ' and ' ) }`, coupons[ codes[ 0 ] ].description );

	const downloads = { csv: `${ codes.join( '\r\n' ) }\r\n`, txt: `${ codes.join( '\n' ) }\n` };
	for ( const [ format, text ] of Object.entries( downloads ) ) {
		const waiting = page.waitForEvent( 'download' );
		await page.locator( `#fgcbg-download-${ format }` ).click();
		const download = await waiting;
		// nosemgrep: javascript_pathtraversal_rule-non-literal-fs-filename, gitlab.eslint.detect-non-literal-fs-filename
		const saved = fs.readFileSync( await download.path(), 'utf8' );
		check( `the .${ format } file holds the codes`, download.suggestedFilename() === `free-gift-coupon-codes.${ format }` && saved === text, download.suggestedFilename() );
	}

	// Only Chromium lets a test read the clipboard.
	if ( engine === 'chromium' ) {
		await context.grantPermissions( [ 'clipboard-read', 'clipboard-write' ], { origin: BASE } );
		await page.locator( '#fgcbg-copy-codes' ).click();
		await page.locator( '#fgcbg-copy-status:not([hidden])' ).waitFor();
		const copied = await page.evaluate( () => navigator.clipboard.readText() );
		// nosemgrep: javascript.lang.correctness.no-replaceall.no-replaceall
		check( 'the copy button puts the codes on the clipboard', copied.replaceAll( '\r\n', '\n' ) === codes.join( '\n' ), copied );
	}
	await page.evaluate( () => Object.defineProperty( navigator, 'clipboard', { configurable: true, value: undefined } ) );
	await page.locator( '#fgcbg-copy-codes' ).click();
	await page.locator( '#fgcbg-copy-status.is-error' ).waitFor();
	const selected = await page.locator( '#fgcbg-generated-codes' ).evaluate( ( field ) => field.value.slice( field.selectionStart, field.selectionEnd ) );
	check( 'without a clipboard the codes are selected for copying', selected === codes.join( '\n' ), selected );
	await axe( page, 'the screen after a refused copy' );

	await page.locator( '#number_of_coupons' ).fill( '1' );
	let release;
	const held = new Promise( ( resolve ) => {
		release = resolve;
	} );
	await intercept( page, async ( route ) => {
		await held;
		await route.continue();
	} );
	const running = generate( page );
	await page.locator( '.fgcbg-form.loading' ).waitFor();
	const begin = await bar.evaluate( ( element ) => ( { moving: element.getAnimations().length, width: element.getBoundingClientRect().width } ) );
	check( 'a second run starts with an empty bar and its own words', begin.width === 0 && begin.moving === 0 && await words.innerText() === 'Generating coupons: 0 of 1', { ...begin, words: await words.innerText() } );
	release();
	const second = await running;
	check( 'it replaces the codes and the notice', second.codes.length === 1 && ! codes.includes( second.codes[ 0 ] ) && second.success.join() === 'Coupons generated: 1. Copy or download the codes below.', second );
	check( 'the run caused no script error', errors.length === 0, errors );
}

/* Gifts that need care: no price, a draft, markup in the name, and a run confirmed above 25. */
async function unusualGifts( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	await chooseProduct( page, 'Tote', 'Tote' );
	await page.locator( '#number_of_coupons' ).fill( '26' );
	page.once( 'dialog', ( dialog ) => dialog.accept() );
	const large = await generate( page );
	check( 'accepting the question generates 26 coupons', large.codes.length === 26, large );
	check( 'markup in a product name is taken out of the description', stored( 'coupon', large.codes[ 0 ] )[ large.codes[ 0 ] ].description === 'Auto-generated coupon for Tote Bag & "Co"', stored( 'coupon', large.codes[ 0 ] ) );

	await openGenerator( page );
	await chooseProduct( page, 'No Price', 'No Price Pin' );
	await page.locator( '#number_of_coupons' ).fill( '11' );
	const priceless = await generate( page );
	check( 'a gift without a price is created with one warning that names it', priceless.codes.length === 11 && priceless.success.length === 1 && priceless.warning.length === 1 && priceless.warning[ 0 ].includes( 'No Price Pin' ), priceless );
	await axe( page, 'the screen with a warning' );
	for ( const name of [ 'draft', 'sold_out' ] ) {
		const answer = await request( page, [ [ 'product_ids[]', String( ids[ name ] ) ], [ 'batch_size', '1' ] ] );
		check( `a gift that is ${ name.replace( '_', ' ' ) } is created`, answer.status === 200 && answer.codes.length === 1, answer.body );
	}
}

/* What the screen does when a request fails, and when the user leaves during a run. */
async function failures( browser ) {
	const { context, page } = await login( browser );
	await openGenerator( page );
	await chooseProduct( page, 'Gift Mug' );
	await page.locator( '#number_of_coupons' ).fill( '20' );
	await intercept( page, ( route, number ) => ( number === 1 ? route.continue() : route.fulfill( { status: 500, contentType: 'application/json', body: JSON.stringify( { success: false, data: { message: 'The database is away.' } } ) } ) ) );
	const partial = await generate( page );
	check( 'a run that fails halfway shows the error and keeps the codes it has', partial.error.join() === 'The database is away.' && partial.success.length === 0 && partial.codes.length === 10, partial );
	check( 'the words beside the bar say where it stopped', await page.locator( '#fgcbg-progress-text' ).innerText() === 'Stopped: 10 of 20' );
	check( 'those ten coupons exist', Object.values( stored( 'coupon', ...partial.codes ) ).every( Boolean ) );
	await page.unroute( '**/admin-ajax.php' );

	await intercept( page, ( route ) => route.fulfill( { contentType: 'text/html', body: '<b>Warning</b>: {"success":true' } ) );
	const unreadable = await generate( page );
	check( 'an unreadable answer says that coupons may exist', unreadable.error.join().includes( 'could not be read' ) && unreadable.codes.length === 0, unreadable );
	await page.unroute( '**/admin-ajax.php' );
	await intercept( page, ( route ) => route.abort() );
	const offline = await generate( page );
	check( 'so does a lost connection', offline.error.join().includes( 'could not be read' ), offline );
	await page.unroute( '**/admin-ajax.php' );

	let release;
	const held = new Promise( ( resolve ) => {
		release = resolve;
	} );
	await intercept( page, async ( route ) => {
		await held;
		await route.continue();
	} );
	await page.locator( '.fgcbg-form .button-primary' ).click();
	check( 'the button is off during a run', await page.locator( '.fgcbg-form .button-primary' ).isDisabled() );
	const locked = await page.locator( FIELDS ).evaluateAll( ( fields ) => fields.map( ( field ) => field.disabled ) );
	check( 'so are the fields, the product search among them', locked.length === 5 && locked.every( Boolean ) && await page.locator( '.fgcbg-form .select2-container--disabled' ).count() === 1, locked );
	// What a script or an extension writes into a locked field does not reach the run's later requests.
	await page.locator( '#coupon_prefix' ).evaluate( ( field ) => {
		field.value = 'later';
	} );
	const question = page.waitForEvent( 'dialog' );
	await page.evaluate( () => {
		setTimeout( () => globalThis.location.assign( '/wp-admin/' ), 0 );
	} );
	const dialog = await question;
	check( 'leaving during a run asks first', dialog.type() === 'beforeunload', dialog.type() );
	await dialog.dismiss();
	release();
	const stayed = await runResult( page );
	check( 'staying lets the run finish', stayed.codes.length === 20 && stayed.success.length === 1, stayed );
	check( 'all its coupons are made from the choices it started with', stayed.codes.every( ( code ) => code.length === 12 ), stayed.codes );
	check( 'the fields are free again after it', ( await page.locator( FIELDS ).evaluateAll( ( fields ) => fields.map( ( field ) => field.disabled ) ) ).every( ( disabled ) => ! disabled ) && await page.locator( '.fgcbg-form .select2-container--disabled' ).count() === 0 );
	await page.unroute( '**/admin-ajax.php' );

	const outdated = await request( page, [ ...ONE_MUG, [ 'nonce', '0123456789' ] ] );
	check( 'the shop refuses another nonce', outdated.status === 403 && outdated.body === '-1', outdated );
	await context.clearCookies();
	const loggedOut = await generate( page );
	check( 'a session that has ended asks to reload the page', loggedOut.error.join().includes( 'Your session has expired' ), loggedOut );
}

/* Loading the page again during a run. Firefox keeps the state of the fields of a page it reloads. */
async function reloadDuringRun( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	await chooseProduct( page, 'Gift Mug' );
	await page.locator( '#number_of_coupons' ).fill( '1' );
	await intercept( page, () => undefined );
	await page.locator( '.fgcbg-form .button-primary' ).click();
	await page.locator( '.fgcbg-form.loading' ).waitFor();
	page.once( 'dialog', ( dialog ) => dialog.accept() );
	await page.reload();
	await page.locator( '.fgcbg-form .select2-container' ).waitFor();
	const off = await page.locator( `${ FIELDS }, .fgcbg-form .button-primary` ).evaluateAll( ( fields ) => fields.filter( ( field ) => field.disabled ).map( ( field ) => field.id || field.className ) );
	check( 'the form can be used after a reload during a run', off.length === 0 && await page.locator( '.fgcbg-form .select2-container--disabled' ).count() === 0, off );
}

/**
 * Move the focus with the keyboard until it is on an element.
 *
 * @param {import('@playwright/test').Page} page     Page.
 * @param {string}                          key      Key that moves the focus.
 * @param {string}                          selector The element.
 * @return {Promise<boolean>} Whether the focus got there.
 */
async function reach( page, key, selector ) {
	for ( let step = 0; step < 15; step++ ) {
		if ( await page.locator( selector ).evaluate( ( element ) => element.matches( ':focus' ) ) ) {
			return true;
		}
		await page.keyboard.press( key );
	}
	return false;
}

/* A whole run with the keyboard. */
async function keyboard( browser, engine ) {
	const { page } = await login( browser );
	await openGenerator( page );
	await page.locator( '.fgcbg-form .select2-search__field' ).focus();
	await page.keyboard.type( 'Sticker' );
	await page.locator( '.select2-results__option', { hasText: 'Sticker Pack' } ).first().waitFor();
	await page.keyboard.press( 'Enter' );
	await page.keyboard.press( 'Escape' );
	// Safari moves only between fields with Tab, unless its user has chosen otherwise.
	const next = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
	check( 'Tab reaches the number of coupons', await reach( page, next, '#number_of_coupons' ) );
	await page.keyboard.press( 'ControlOrMeta+a' );
	await page.keyboard.type( '2' );
	check( 'Tab reaches the button', await reach( page, next, '.fgcbg-form .button-primary' ) );
	await page.keyboard.press( 'Enter' );
	const { codes, success } = await runResult( page );
	check( 'the run works without a mouse', codes.length === 2 && success.length === 1, { codes, success } );
	check( 'the focus is back on the button', await page.locator( '.fgcbg-form .button-primary' ).evaluate( ( element ) => element.matches( ':focus' ) ) );
}

/* The screen without JavaScript, and without its own script. */
async function withoutScript( browser ) {
	const { context } = await login( browser );
	const plain = await newContext( browser, { javaScriptEnabled: false, storageState: await context.storageState() } );
	const page = await plain.newPage();
	await page.goto( GENERATOR );
	check( 'without JavaScript the screen says that it needs it', ( await page.locator( '.wrap' ).innerText() ).includes( 'The coupon generator needs JavaScript' ) );
}

/* Direct requests: every answer of the shop, and values that no form would send. */
async function requests( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	const mug = [ 'product_ids[]', String( ids.mug ) ];
	const refused = [
		[ 'no product', [ [ 'batch_size', '1' ] ], 400, 'select at least one product' ],
		[ 'a product in the trash', [ mug, [ 'product_ids[]', String( ids.trashed ) ] ], 400, 'not available' ],
		[ 'a page instead of a product', [ [ 'product_ids[]', String( ids.classic_cart ) ] ], 400, 'not available' ],
		[ 'a product that does not exist', [ [ 'product_ids[]', '99999999' ] ], 403, 'do not have permission' ],
		[ 'more than 20 products', Array.from( { length: 21 }, ( _, index ) => [ 'product_ids[]', String( index + 1 ) ] ), 400, 'no more than 20' ],
		[ 'today as the expiry date', [ mug, [ 'coupon_expiry_date', day( 0 ) ] ], 400, 'expiry date after today' ],
		[ 'a day that does not exist', [ mug, [ 'coupon_expiry_date', '2028-02-30' ] ], 400, 'expiry date after today' ],
		[ 'a date that is no date', [ mug, [ 'coupon_expiry_date', 'tomorrow' ] ], 400, 'expiry date after today' ],
		[ 'a year with five digits', [ mug, [ 'coupon_expiry_date', '10000-01-01' ] ], 400, 'expiry date after today' ],
	];
	const before = stored( 'count' );
	for ( const [ label, entries, status, text ] of refused ) {
		const answer = await request( page, entries );
		check( `refused: ${ label }`, answer.status === status && answer.message.includes( text ), answer.body );
	}
	check( 'none of them created a coupon', stored( 'count' ) === before );

	const accepted = [
		[ 'a batch size over the limit gives 100', [ mug, [ 'batch_size', '500' ] ], ( { codes } ) => codes.length === 100 ],
		[ 'a batch size that is a list gives the default of 10', [ mug, [ 'batch_size[]', '3' ] ], ( { codes } ) => codes.length === 10 ],
		[ 'the lowest number there is stays within the limits', [ mug, [ 'batch_size', '-9223372036854775808' ], [ 'coupon_code_length', '-9223372036854775808' ] ], ( { codes } ) => codes.length === 100 && codes[ 0 ].length === 24 ],
		[ 'a prefix that is a list is ignored', [ ...ONE_MUG, [ 'coupon_prefix[]', 'x' ] ], ( { codes } ) => codes[ 0 ]?.length === 12 ],
		[ 'a prefix with markup keeps letters and digits', [ ...ONE_MUG, [ 'coupon_prefix', 'A!b2?ü c' ] ], ( { codes } ) => codes[ 0 ]?.startsWith( 'ab2c' ) && codes[ 0 ].length === 16 ],
		[ 'one product named twice is one gift', [ ...ONE_MUG, mug ], ( { codes } ) => stored( 'coupon', codes[ 0 ] )[ codes[ 0 ] ].gifts.length === 1 ],
		[ 'the last day WooCommerce accepts is accepted', [ ...ONE_MUG, [ 'coupon_expiry_date', '9999-12-31' ] ], ( { codes } ) => stored( 'coupon', codes[ 0 ] )[ codes[ 0 ] ].expires === '9999-12-31 00:00:00' ],
	];
	for ( const [ label, entries, test ] of accepted ) {
		const answer = await request( page, entries );
		check( label, answer.status === 200 && test( answer ), answer.body.slice( 0, 300 ) );
	}
}

/* Who may use the generator, and for which products. */
async function permissions( browser ) {
	const visitor = await ( await newContext( browser ) ).newPage();
	await visitor.goto( GENERATOR );
	check( 'a visitor is sent to the login', visitor.url().includes( 'wp-login.php' ), visitor.url() );
	const anonymous = await request( visitor, ONE_MUG );
	check( 'a visitor\'s request is unknown to the shop', anonymous.status === 400 && anonymous.body === '0', anonymous );

	for ( const user of [ 'customer', 'editor' ] ) {
		const { page } = await login( browser, user );
		await page.goto( GENERATOR );
		check( `the ${ user } does not get the screen`, await page.locator( '.fgcbg-form' ).count() === 0, page.url() );
		const answer = await request( page, ONE_MUG );
		check( `the ${ user }'s request is refused`, answer.status === 403, answer );
	}

	const manager = await login( browser, 'manager' );
	await openGenerator( manager.page );
	await chooseProduct( manager.page, 'Gift Mug' );
	await manager.page.locator( '#number_of_coupons' ).fill( '1' );
	check( 'the shop manager generates a coupon', ( await generate( manager.page ) ).codes.length === 1 );

	const clerk = await login( browser, 'clerk' );
	await clerk.page.goto( GENERATOR.replace( 'admin.php?', 'edit.php?post_type=shop_coupon&' ) );
	check( 'a user with coupon rights alone gets the screen under Coupons', await clerk.page.locator( '.fgcbg-form' ).count() === 1, clerk.page.url() );
	const own = await request( clerk.page, [ [ 'product_ids[]', String( ids.clerk_pin ) ], [ 'batch_size', '1' ] ] );
	check( 'that user can give away an own product', own.codes.length === 1, own.body );
	const others = await request( clerk.page, ONE_MUG );
	check( 'but not another user\'s product', others.status === 403 && others.message.includes( 'one or more selected products' ), others.body );
	const variation = await request( clerk.page, [ [ 'product_ids[]', String( ids.hoodie_large ) ], [ 'batch_size', '1' ] ] );
	check( 'nor an own variation of another user\'s product', variation.status === 403, variation.body );
}

/* The coupon in WooCommerce's editor with Free Gift Coupons: a generated one matches a handmade one. */
async function editor( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	const [ generated ] = await createCodes( page, [ ids.mug, ids.hoodie_small ] );

	const handmade = `handmade${ Date.now() }`;
	await page.goto( `${ BASE }/wp-admin/post-new.php?post_type=shop_coupon` );
	await page.locator( '#title' ).fill( handmade );
	await page.locator( '#discount_type' ).selectOption( 'free_gift' );
	for ( const [ term, label ] of [ [ 'Gift Mug', 'Gift Mug' ], [ 'Hoodie', 'Small' ] ] ) {
		await page.locator( '#free_gift_ids + .select2-container' ).click();
		await page.keyboard.type( term );
		await page.locator( '.select2-results__option', { hasText: label } ).first().click();
		await page.locator( '#wc-free-gift-table .product-title', { hasText: label } ).waitFor();
	}
	await page.locator( '#publish' ).click();
	await page.locator( '#message.updated, .notice-success' ).first().waitFor();
	const both = stored( 'coupon', generated, handmade );
	for ( const key of [ 'type', 'gifts', 'free_shipping', 'sync_ids', 'status' ] ) {
		check( `a generated coupon stores "${ key }" as Free Gift Coupons does`, isDeepStrictEqual( sorted( both[ generated ] )[ key ], sorted( both[ handmade ] )[ key ] ), [ both[ generated ][ key ], both[ handmade ][ key ] ] );
	}

	await page.goto( `${ BASE }/wp-admin/post.php?action=edit&post=${ both[ generated ].id }` );
	await page.locator( '#wc-free-gift-table .product-title' ).first().waitFor();
	const gifts = await page.locator( '#wc-free-gift-table .product-title' ).allInnerTexts();
	check( 'the editor shows the gifts of a generated coupon', gifts.length === 2 && gifts[ 0 ].includes( 'Gift Mug' ) && gifts[ 1 ].includes( 'Small' ), gifts );
	await page.locator( '#publish' ).click();
	await page.locator( '#message.updated, .notice-success' ).first().waitFor();
	const saved = stored( 'coupon', generated )[ generated ];
	check( 'saving it there changes nothing', isDeepStrictEqual( sorted( saved ), sorted( both[ generated ] ) ), [ both[ generated ], saved ] );
}

/* The plugin without Free Gift Coupons, and without WooCommerce. */
async function missingPlugins( browser ) {
	const { page } = await login( browser );
	await openGenerator( page );
	const manager = await login( browser, 'manager' );
	try {
		cli( 'plugin', 'deactivate', 'woocommerce-free-gift-coupons' );
		const answer = await request( page, ONE_MUG );
		check( 'without Free Gift Coupons a request is refused', answer.status === 400 && answer.message.includes( 'must be active' ), answer.body );
		await page.goto( GENERATOR );
		check( 'and the screen says what is missing', ( await page.locator( '.notice-error:visible' ).allInnerTexts() ).join().includes( 'requires Free Gift Coupons for WooCommerce' ) );
		await manager.page.goto( `${ BASE }/wp-admin/edit.php?post_type=product` );
		check( 'a shop manager is not told on other screens', ! ( await page.locator( 'body' ).innerText() ).includes( 'critical error' ) && await manager.page.locator( '.notice-error', { hasText: 'requires Free Gift Coupons' } ).count() === 0 );
		cli( 'plugin', 'deactivate', 'woocommerce' );
		await page.goto( `${ BASE }/wp-admin/plugins.php` );
		check( 'without WooCommerce the plugin says so and does no more', ( await page.locator( '.notice-error:visible' ).allInnerTexts() ).join().includes( 'requires WooCommerce to be installed' ) && await page.locator( '#adminmenu a[href$="page=free-gift-bulk-coupon-generator"]' ).count() === 0 );
	} finally {
		cli( 'plugin', 'activate', 'woocommerce', 'woocommerce-free-gift-coupons', 'free-gift-bulk-coupon-generator' );
	}
	await openGenerator( page );
	check( 'the screen works again when both are back', ( await createCodes( page, [ ids.mug ] ) ).length === 1 );
}

run( 'generator', engines, {
	'the form': form,
	'a long product name': longName,
	'a whole run': wholeRun,
	'unusual gifts': unusualGifts,
	'failures during a run': failures,
	'a reload during a run': reloadDuringRun,
	'keyboard use': keyboard,
	'without JavaScript': withoutScript,
	'direct requests': requests,
	permissions,
	'the coupon editor': editor,
	'missing plugins': missingPlugins,
} );
