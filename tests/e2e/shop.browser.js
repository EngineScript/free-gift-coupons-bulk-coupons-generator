/*
 * What shoppers and the shop's staff do with generated coupons, with WooCommerce and Free Gift
 * Coupons for WooCommerce: cart and checkout (the classic and the block ones), limits, stock,
 * variations, cancelled orders, and orders made in the admin.
 *
 *   node tests/e2e/shop.browser.js [chromium|firefox|webkit]
 *
 * See tests/e2e/README.md. Without a browser name it runs in all three.
 */

const { BASE, check, cli, createCodes, ids, login, newContext, openGenerator, run, stored } = require( './lib.js' );

const engines = process.argv[ 2 ] ? [ process.argv[ 2 ] ] : [ 'chromium', 'firefox', 'webkit' ];

/** The two kinds of cart and checkout that WooCommerce has, and how a shopper uses each. */
const KINDS = {
	classic: {
		cart: ids.classic_cart,
		pay: ids.classic_pay,
		row: '.woocommerce-cart-form__cart-item',
		name: '.product-name',
		price: '.product-subtotal',
		total: '.order-total .woocommerce-Price-amount',
		applied: 'tr.cart-discount',
		remove: 'a.woocommerce-remove-coupon',
		async apply( page, code ) {
			await page.locator( '#coupon_code' ).fill( code );
			await page.locator( 'button[name="apply_coupon"]' ).click();
		},
		async fillAddress( page ) {
			for ( const [ field, value ] of Object.entries( { first_name: 'Test', last_name: 'Shopper', address_1: '1 Example Street', city: 'New York', postcode: '10001', phone: '2125550100', email: 'shopper@example.invalid' } ) ) {
				await page.locator( `#billing_${ field }` ).fill( value );
			}
		},
		place: '#place_order',
	},
	block: {
		cart: ids.block_cart,
		pay: ids.block_pay,
		row: '.wc-block-cart-items__row',
		name: '.wc-block-cart-item__product',
		price: '.wc-block-cart-item__total',
		total: '.wc-block-components-totals-footer-item .wc-block-components-totals-item__value',
		applied: '.wc-block-components-totals-discount__coupon-list .wc-block-components-chip',
		remove: '.wc-block-components-totals-discount__coupon-list .wc-block-components-chip__remove',
		async apply( page, code ) {
			const field = page.locator( '.wc-block-components-totals-coupon__input input' );
			if ( ! await field.isVisible() ) {
				await page.locator( '.wc-block-components-totals-coupon .wc-block-components-panel__button' ).click();
			}
			await field.fill( code );
			await page.locator( '.wc-block-components-totals-coupon__button' ).click();
		},
		async fillAddress( page ) {
			await page.locator( '#email' ).fill( 'shopper@example.invalid' );
			for ( const [ field, value ] of Object.entries( { first_name: 'Test', last_name: 'Shopper', address_1: '1 Example Street', city: 'New York', postcode: '10001' } ) ) {
				await page.locator( `#billing-${ field }` ).fill( value );
			}
		},
		place: '.wc-block-components-checkout-place-order-button',
	},
};
const NOTICES = '.woocommerce-error, .woocommerce-message, .woocommerce-info, .coupon-error-notice, .wc-block-components-notice-banner, .wc-block-components-validation-error';

/**
 * Create coupons as the administrator, for the shoppers of a test.
 *
 * @param {import('@playwright/test').Browser} browser Browser.
 * @param {string[][]}                         wanted  For each code, the fixture's names of its gifts.
 * @return {Promise<string[]>} One code for each list.
 */
async function codesFor( browser, ...wanted ) {
	const { context, page } = await login( browser );
	await openGenerator( page );
	const codes = [];
	for ( const names of wanted ) {
		codes.push( ...await createCodes( page, names.map( ( name ) => ids[ name ] ) ) );
	}
	await context.close();
	return codes;
}

/**
 * Read one cell of a line, on one line.
 *
 * @param {import('@playwright/test').Locator} row      Line of the cart.
 * @param {string}                             selector Cell.
 * @return {Promise<string>} Its text.
 */
async function cell( row, selector ) {
	return ( await row.locator( selector ).first().innerText() ).replaceAll( /\s+/g, ' ' ).trim();
}

/**
 * Read the cart's lines.
 *
 * @param {import('@playwright/test').Page} page Cart.
 * @param {Object}                          kind One of KINDS.
 * @return {Promise<{ name: string, price: string }[]>} Name and total of each line.
 */
async function lines( page, kind ) {
	const rows = await page.locator( kind.row ).all();
	return Promise.all( rows.map( async ( row ) => ( { name: await cell( row, kind.name ), price: await cell( row, kind.price ) } ) ) );
}

/**
 * Tell whether the cart shows a line as free: the classic cart in its price, the block one beside a zero.
 *
 * @param {{ name: string, price: string }} line Line as lines() returns it.
 * @return {boolean} Whether it is free.
 */
function isFree( line ) {
	return line.price.includes( 'Free' ) || ( line.price === '$0.00' && line.name.includes( 'Free!' ) );
}

/**
 * Open the cart and wait for its lines.
 *
 * @param {import('@playwright/test').Page} page Page.
 * @param {Object}                          kind One of KINDS.
 */
async function openCart( page, kind ) {
	await page.goto( `${ BASE }/?page_id=${ kind.cart }` );
	await page.locator( kind.row ).first().waitFor();
}

/**
 * Open the cart of a new shopper with products in it.
 *
 * @param {import('@playwright/test').Browser} browser  Browser.
 * @param {Object}                             kind     One of KINDS.
 * @param {string[]}                           products The fixture's names of the products to buy.
 * @return {Promise<import('@playwright/test').Page>} The cart.
 */
async function shopper( browser, kind, products = [ 'paid' ] ) {
	const page = await ( await newContext( browser ) ).newPage();
	for ( const name of products ) {
		await page.goto( `${ BASE }/?add-to-cart=${ ids[ name ] }` );
	}
	await openCart( page, kind );
	return page;
}

/**
 * Apply a coupon and wait for the shop's answer. An earlier notice can still be on the page, so a
 * notice alone does not show that the shop has answered.
 *
 * @param {import('@playwright/test').Page} page Cart.
 * @param {Object}                          kind One of KINDS.
 * @param {string}                          code Coupon.
 */
async function applyAnswered( page, kind, code ) {
	const answer = page.waitForResponse( ( response ) => /apply_coupon|apply-coupon|store\/v1\/batch/.test( response.url() ) );
	await kind.apply( page, code );
	await ( await answer ).finished();
}

/**
 * Apply a coupon that the cart must accept.
 *
 * @param {import('@playwright/test').Page} page  Cart.
 * @param {Object}                          kind  One of KINDS.
 * @param {string}                          code  Coupon.
 * @param {number}                          count Number of lines the cart has afterwards.
 */
async function applyAccepted( page, kind, code, count ) {
	await kind.apply( page, code );
	await page.locator( kind.applied, { hasText: code } ).waitFor();
	await page.locator( kind.row ).nth( count - 1 ).waitFor();
}

/**
 * Apply a coupon that the cart must refuse.
 *
 * @param {import('@playwright/test').Page} page Cart.
 * @param {Object}                          kind One of KINDS.
 * @param {string}                          code Coupon.
 * @param {RegExp}                          text Text of the message to wait for.
 * @return {Promise<number>} Number of coupons that are applied afterwards.
 */
async function applyRefused( page, kind, code, text ) {
	await kind.apply( page, code );
	await page.locator( NOTICES, { hasText: text } ).first().waitFor();
	return page.locator( kind.applied ).count();
}

/**
 * Wait for the page that confirms an order, and read the order.
 *
 * @param {import('@playwright/test').Page} page Checkout, after the button was pressed.
 * @return {Promise<Object>} The order as state.php prints it, with its ID.
 */
async function placedOrder( page ) {
	await page.waitForURL( /order-received/, { timeout: 90000 } );
	const id = Number( new URL( page.url() ).searchParams.get( 'order-received' ) || /order-received\/(\d+)/.exec( page.url() )?.[ 1 ] );
	return { id, ...stored( 'order', String( id ) ) };
}

/**
 * Order what is in the cart, paid on delivery.
 *
 * @param {import('@playwright/test').Page} page Cart.
 * @param {Object}                          kind One of KINDS.
 * @return {Promise<Object>} The order as state.php prints it, with its ID.
 */
async function placeOrder( page, kind ) {
	await page.goto( `${ BASE }/?page_id=${ kind.pay }` );
	await kind.fillAddress( page );
	await page.locator( kind.place ).click();
	// WooCommerce refuses the order when it is still saving the address, and asks to try again.
	const busy = page.locator( NOTICES, { hasText: 'Your cart changed during checkout' } ).first();
	await Promise.race( [ page.waitForURL( /order-received/, { timeout: 90000 } ), busy.waitFor( { timeout: 90000 } ) ] );
	if ( ! page.url().includes( 'order-received' ) && await busy.isVisible() ) {
		await page.locator( kind.place ).click();
	}
	return placedOrder( page );
}

/**
 * Apply a second coupon beside the first; WooCommerce replaces the first one or refuses the second.
 *
 * @param {import('@playwright/test').Page} page Cart with a coupon.
 * @param {Object}                          kind One of KINDS.
 * @param {string}                          code Second coupon.
 * @return {Promise<{ applied: number, names: string }>} Number of applied coupons, and the names in the cart.
 */
async function kindOther( page, kind, code ) {
	await applyAnswered( page, kind, code );
	await openCart( page, kind );
	return { applied: await page.locator( kind.applied ).count(), names: ( await lines( page, kind ) ).map( ( line ) => line.name ).join( ', ' ) };
}

/* One shopper's way through one kind of cart: apply, remove, apply again, order; then others try the code. */
async function redeem( browser, kind, label ) {
	const [ code, second ] = await codesFor( browser, [ 'mug', 'stickers' ], [ 'markup' ] );
	const page = await shopper( browser, kind );
	const total = await page.locator( kind.total ).first().innerText();
	// Shoppers type a code as they like.
	await applyAccepted( page, kind, code.toUpperCase(), 3 );
	const cart = await lines( page, kind );
	check( `${ label }: the coupon puts both gifts in the cart, free`, [ 'Gift Mug', 'Sticker Pack' ].every( ( name ) => cart.some( ( line ) => line.name.includes( name ) && isFree( line ) ) ), cart );
	check( `${ label }: the total stays what the shopper buys`, total.includes( '20.00' ) && await page.locator( kind.total ).first().innerText() === total, total );
	check( `${ label }: the number of a gift cannot be changed`, await page.locator( kind.row, { hasText: 'Gift Mug' } ).locator( 'input[type="number"]:visible:enabled' ).count() === 0 );

	await page.locator( kind.remove ).click();
	await page.locator( kind.row, { hasText: 'Gift Mug' } ).waitFor( { state: 'detached' } );
	const without = await lines( page, kind );
	check( `${ label }: taking the coupon away takes the gifts away`, without.length === 1 && without[ 0 ].name.includes( 'Paid Notebook' ), without );
	await applyAccepted( page, kind, code, 3 );

	const other = await kindOther( page, kind, second );
	check( `${ label }: a second generated coupon does not add to the first`, other.applied === 1 && ! ( other.names.includes( 'Gift Mug' ) && other.names.includes( 'Tote' ) ), other );
	await openCart( page, kind );
	if ( ! other.names.includes( 'Gift Mug' ) ) {
		await page.locator( kind.remove ).click();
		await page.locator( kind.applied ).waitFor( { state: 'detached' } );
		await applyAccepted( page, kind, code, 3 );
	}

	const order = await placeOrder( page, kind );
	check( `${ label }: the order has the paid product and the gifts at no cost`, order.total === 20 && order.coupons.join() === code && order.items.map( ( item ) => `${ item[ 0 ] } ${ item[ 1 ] } ${ item[ 2 ] }` ).toSorted().join() === 'Gift Mug 1 0,Paid Notebook 1 20,Sticker Pack 1 0', order );
	check( `${ label }: the coupon counts as used`, stored( 'coupon', code )[ code ].usage_count === 1 );

	const late = await shopper( browser, kind );
	check( `${ label }: nobody can use it again`, await applyRefused( late, kind, code, /usage limit|already been used|has been reached/i ) === 0 && ( await lines( late, kind ) ).length === 1 );
	cli( 'eval', `wc_get_order( ${ order.id } )->update_status( 'cancelled' );` );
	check( `${ label }: cancelling the order gives the coupon back`, stored( 'coupon', code )[ code ].usage_count === 0 );
	await openCart( late, kind );
	await applyAccepted( late, kind, code, 3 );
	check( `${ label }: and it works for the next shopper`, ( await lines( late, kind ) ).length === 3 );
}

/*
 * Two shoppers have the same code in their carts, and one orders while the other is at the checkout.
 * The block checkout stops the other order once and says why. In the classic one, Free Gift Coupons
 * for WooCommerce clears WooCommerce's message, and the order goes through without the gift.
 */
async function sharedCode( browser ) {
	const codes = await codesFor( browser, [ 'mug' ], [ 'mug' ] );
	for ( const [ label, kind ] of Object.entries( KINDS ) ) {
		const code = codes.pop();
		const [ slow, fast ] = [ await shopper( browser, kind ), await shopper( browser, kind ) ];
		await applyAccepted( slow, kind, code, 2 );
		await applyAccepted( fast, kind, code, 2 );
		await slow.goto( `${ BASE }/?page_id=${ kind.pay }` );
		await kind.fillAddress( slow );
		const first = await placeOrder( fast, kind );
		check( `${ label }: of two shoppers with one code, the first to order gets the gift`, first.coupons.join() === code && first.items.length === 2, first );

		await slow.locator( kind.place ).click();
		await slow.locator( NOTICES, { hasText: /removed from your (cart|order)/i } ).or( slow.getByText( 'Your order has been received' ) ).first().waitFor();
		if ( ! slow.url().includes( 'order-received' ) ) {
			await slow.locator( kind.place ).click();
		}
		const late = await placedOrder( slow );
		check( `${ label }: the other one's order has no gift and no coupon`, late.total === 20 && late.coupons.length === 0 && late.items.length === 1, late );
		check( `${ label }: and the code was used once`, stored( 'coupon', code )[ code ].usage_count === 1 );
	}
}

/* Codes a cart must refuse. */
async function refusals( browser ) {
	const [ expired, trashed ] = await codesFor( browser, [ 'mug' ], [ 'mug' ] );
	cli( 'eval', `$c = new WC_Coupon( '${ expired }' ); $c->set_date_expires( time() - 60 ); $c->save(); wp_trash_post( wc_get_coupon_id_by_code( '${ trashed }' ) );` );
	for ( const [ label, kind ] of Object.entries( KINDS ) ) {
		const page = await shopper( browser, kind );
		check( `${ label }: an expired coupon is refused`, await applyRefused( page, kind, expired, /expired/i ) === 0 );
		await openCart( page, kind );
		check( `${ label }: a coupon in the trash is refused`, await applyRefused( page, kind, trashed, /does not exist|cannot be applied/i ) === 0 );
	}
}

/* Gifts that differ: a variation, a product with a choice, one that is bought too, one per order, and ones that cannot be given. */
async function gifts( browser ) {
	const [ variation, parent, bought, single, soldOut, draft, mixed ] = await codesFor( browser, [ 'hoodie_small' ], [ 'hoodie' ], [ 'mug' ], [ 'one_each' ], [ 'sold_out' ], [ 'draft' ], [ 'no_price', 'mug' ] );
	const kind = KINDS.classic;

	const first = await shopper( browser, kind );
	await applyAccepted( first, kind, variation, 2 );
	const small = ( await lines( first, kind ) ).find( ( line ) => line.name.includes( 'Gift Hoodie' ) );
	check( 'a variation arrives as the one that was chosen', small?.name.includes( 'Small' ) && small.price.includes( 'Free' ), small );
	const order = await placeOrder( first, kind );
	check( 'and is that variation in the order', order.items.some( ( item ) => item[ 3 ] === ids.hoodie_small && item[ 2 ] === 0 ), order );

	const second = await shopper( browser, kind );
	await applyAccepted( second, kind, parent, 2 );
	const open = second.locator( kind.row, { hasText: 'Gift Hoodie' } );
	const size = second.locator( '.woocommerce-cart-form select[name^="attribute_"]' );
	await size.waitFor();
	await second.goto( `${ BASE }/?page_id=${ kind.pay }` );
	check( 'a product with variations cannot be ordered before the shopper has chosen one', await second.locator( kind.place ).count() === 0 && ( await second.locator( 'main' ).innerText() ).includes( 'issues with the items in your cart' ) );
	await openCart( second, kind );
	await size.selectOption( { label: 'Large' } );
	await second.getByRole( 'button', { name: 'Update gift' } ).click();
	await open.filter( { hasText: 'Large' } ).waitFor();
	const chosen = await placeOrder( second, kind );
	check( 'the size the shopper chooses in the cart is ordered at no cost', chosen.total === 20 && chosen.items.some( ( item ) => item[ 3 ] === ids.hoodie_large && item[ 2 ] === 0 ), chosen );

	const third = await shopper( browser, kind, [ 'paid', 'mug' ] );
	await applyAccepted( third, kind, bought, 3 );
	const mugs = ( await lines( third, kind ) ).filter( ( line ) => line.name.includes( 'Gift Mug' ) ).map( ( line ) => line.price );
	check( 'a mug that is bought keeps its price beside the free one', mugs.length === 2 && mugs.some( ( price ) => price.includes( '15.00' ) ) && mugs.some( ( price ) => price.includes( 'Free' ) ), mugs );

	const fourth = await shopper( browser, kind );
	await applyAccepted( fourth, kind, single, 2 );
	check( 'a product sold one per order can be a gift', ( await lines( fourth, kind ) ).some( ( line ) => line.name.includes( 'Single Badge' ) && line.price.includes( 'Free' ) ) );

	const fifth = await shopper( browser, kind );
	await applyAnswered( fifth, kind, draft );
	await openCart( fifth, kind );
	check( 'a gift that is a draft does not get into the cart', ( await lines( fifth, kind ) ).length === 1, await lines( fifth, kind ) );

	// Free Gift Coupons for WooCommerce adds a gift that is sold out, and WooCommerce then takes no order.
	const sixth = await shopper( browser, kind );
	await applyAccepted( sixth, kind, soldOut, 2 );
	await sixth.goto( `${ BASE }/?page_id=${ kind.pay }` );
	check( 'a gift that is sold out cannot be ordered', await sixth.locator( kind.place ).count() === 0 && ( await sixth.locator( 'main' ).innerText() ).includes( 'issues with the items in your cart' ) );
	await openCart( sixth, kind );
	await sixth.locator( kind.row, { hasText: 'Sold Out Poster' } ).locator( 'a.remove' ).click();
	await sixth.locator( kind.row, { hasText: 'Sold Out Poster' } ).waitFor( { state: 'detached' } );
	const rest = await placeOrder( sixth, kind );
	check( 'and without it the order goes through', rest.total === 20 && rest.items.length === 1, rest );

	const last = await shopper( browser, kind );
	await applyAccepted( last, kind, mixed, 2 );
	const names = ( await lines( last, kind ) ).map( ( line ) => line.name ).join();
	check( 'beside a gift that cannot be given the other one still arrives', names.includes( 'Gift Mug' ) && ! names.includes( 'No Price Pin' ), names );
}

/**
 * Read how many of the product with limited stock are left.
 *
 * @return {number} Number in stock.
 */
function left() {
	return Number( cli( 'eval', `echo wc_get_product( ${ ids.limited } )->get_stock_quantity();` ) );
}

/* A gift with managed stock takes one from the stock, and a cancelled order puts it back. */
async function stock( browser ) {
	const [ code ] = await codesFor( browser, [ 'limited' ] );
	const before = left();
	const page = await shopper( browser, KINDS.block );
	await applyAccepted( page, KINDS.block, code, 2 );
	const order = await placeOrder( page, KINDS.block );
	check( 'a gift is taken from the stock', left() === before - 1, [ before, left() ] );
	cli( 'eval', `wc_get_order( ${ order.id } )->update_status( 'cancelled' );` );
	check( 'a cancelled order puts it back', left() === before, [ before, left() ] );
}

/* Staff use a coupon in an order they edit in the admin. */
async function adminOrder( browser ) {
	const [ code ] = await codesFor( browser, [ 'mug', 'hoodie_large' ] );
	const id = Number( cli( 'eval', `$o = wc_create_order(); $o->add_product( wc_get_product( ${ ids.paid } ) ); $o->calculate_totals(); echo $o->get_id();` ) );
	const { page } = await login( browser, 'manager' );
	await page.goto( `${ BASE }/wp-admin/${ stored( 'order', String( id ) ).storage === 'hpos' ? `admin.php?page=wc-orders&action=edit&id=${ id }` : `post.php?action=edit&post=${ id }` }` );
	page.on( 'dialog', ( dialog ) => ( dialog.type() === 'prompt' ? dialog.accept( code ) : dialog.accept() ) );
	await page.locator( '#woocommerce-order-items .add-coupon' ).click();
	await page.locator( '#order_line_items tr.item', { hasText: 'Gift Mug' } ).waitFor();
	const order = stored( 'order', String( id ) );
	check( 'a coupon applied in the admin adds its gifts to the order for free', order.total === 20 && order.coupons.join() === code && order.items.length === 3 && order.items.filter( ( item ) => item[ 2 ] === 0 ).length === 2, order );
}

run( 'shop', engines, {
	'classic cart and checkout': ( browser ) => redeem( browser, KINDS.classic, 'classic' ),
	'block cart and checkout': ( browser ) => redeem( browser, KINDS.block, 'block' ),
	'two shoppers with one code': sharedCode,
	'codes that are refused': refusals,
	'different gifts': gifts,
	stock,
	'orders in the admin': adminOrder,
} );
