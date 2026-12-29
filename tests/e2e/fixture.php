<?php
/**
 * Fills the test shop: settings, products, pages, and users.
 *
 * Usage: wp eval-file fixture.php <password>. Every user gets that password. The IDs are kept in the
 * option fgcbg_e2e_ids, where the tests read them.
 *
 * @package FreeGiftCouponsBulkGenerator
 */

$password = (string) $args[0];

$options = [
	'woocommerce_coming_soon'           => 'no',
	'woocommerce_onboarding_profile'    => [ 'skipped' => true ],
	'woocommerce_task_list_hidden'      => 'yes',
	'woocommerce_currency'              => 'USD',
	'woocommerce_calc_taxes'            => 'no',
	'woocommerce_enable_coupons'        => 'yes',
	'woocommerce_ship_to_countries'     => 'disabled',
	'woocommerce_default_country'       => 'US:NY',
	'woocommerce_enable_guest_checkout' => 'yes',
	'woocommerce_cod_settings'          => [ 'enabled' => 'yes', 'title' => 'Cash on delivery', 'enable_for_virtual' => 'yes' ],
	// Behind UTC, so that a date read in the wrong time zone shows.
	'timezone_string'                   => 'America/New_York',
];
foreach ( $options as $name => $value ) {
	update_option( $name, $value );
}
WC_Install::create_pages();

/**
 * Creates a simple product.
 *
 * @param string               $name   Name.
 * @param string               $price  Price, or an empty string for none.
 * @param array<string, mixed> $props  More product properties.
 */
function fgcbg_e2e_product( string $name, string $price, array $props = [] ): int {
	$product = new WC_Product_Simple();
	$product->set_props( [ 'name' => $name, 'regular_price' => $price, 'status' => 'publish', 'virtual' => true, ...$props ] );
	return $product->save();
}

/**
 * Creates a page.
 *
 * @param string $title   Title.
 * @param string $content Content.
 */
function fgcbg_e2e_page( string $title, string $content ): int {
	return (int) wp_insert_post( [ 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title, 'post_content' => $content ] );
}

$ids = [
	'paid'         => fgcbg_e2e_product( 'Paid Notebook', '20' ),
	'mug'          => fgcbg_e2e_product( 'Gift Mug', '15' ),
	'stickers'     => fgcbg_e2e_product( 'Sticker Pack', '5' ),
	'long_name'    => fgcbg_e2e_product( 'Handmade Stoneware Breakfast Mug with Reactive Glaze, 400 ml, Forest Green, Set of Two in a Recycled Gift Box', '40' ),
	'markup'       => fgcbg_e2e_product( 'Tote <b>Bag</b> & "Co"', '9' ),
	'no_price'     => fgcbg_e2e_product( 'No Price Pin', '' ),
	'draft'        => fgcbg_e2e_product( 'Unreleased Lamp', '12', [ 'status' => 'draft' ] ),
	'sold_out'     => fgcbg_e2e_product( 'Sold Out Poster', '7', [ 'stock_status' => 'outofstock' ] ),
	'limited'      => fgcbg_e2e_product( 'Limited Print', '8', [ 'manage_stock' => true, 'stock_quantity' => 5 ] ),
	'one_each'     => fgcbg_e2e_product( 'Single Badge', '4', [ 'sold_individually' => true ] ),
	'trashed'      => fgcbg_e2e_product( 'Retired Mug', '10' ),
	'block_cart'   => wc_get_page_id( 'cart' ),
	'block_pay'    => wc_get_page_id( 'checkout' ),
	'classic_cart' => fgcbg_e2e_page( 'Classic cart', '<!-- wp:shortcode -->[woocommerce_cart]<!-- /wp:shortcode -->' ),
	'classic_pay'  => fgcbg_e2e_page( 'Classic checkout', '<!-- wp:shortcode -->[woocommerce_checkout]<!-- /wp:shortcode -->' ),
];
wp_trash_post( $ids['trashed'] );

$size = new WC_Product_Attribute();
$size->set_name( 'Size' );
$size->set_options( [ 'Small', 'Large' ] );
$size->set_visible( true );
$size->set_variation( true );
$hoodie = new WC_Product_Variable();
$hoodie->set_props( [ 'name' => 'Gift Hoodie', 'attributes' => [ $size ], 'status' => 'publish' ] );
$ids['hoodie'] = $hoodie->save();
foreach ( [ 'Small' => '30', 'Large' => '32' ] as $value => $price ) {
	$variation = new WC_Product_Variation();
	$variation->set_props( [ 'parent_id' => $ids['hoodie'], 'attributes' => [ 'size' => $value ], 'regular_price' => $price, 'virtual' => true, 'status' => 'publish' ] );
	$ids[ 'hoodie_' . strtolower( $value ) ] = $variation->save();
}
WC_Product_Variable::sync( $ids['hoodie'] );

// A role that may publish coupons and edit only its own products, without WooCommerce's menu capability.
add_role(
	'coupon_clerk',
	'Coupon Clerk',
	array_fill_keys( [ 'read', 'view_admin_dashboard', 'publish_shop_coupons', 'edit_shop_coupons', 'edit_products', 'edit_product', 'edit_published_products', 'read_product' ], true )
);
foreach ( [ 'manager' => 'shop_manager', 'customer' => 'customer', 'clerk' => 'coupon_clerk', 'editor' => 'editor' ] as $login => $role ) {
	$ids[ $login ] = wp_insert_user( [ 'user_login' => $login, 'user_pass' => $password, 'user_email' => "{$login}@example.invalid", 'role' => $role ] );
}
$ids['clerk_pin'] = fgcbg_e2e_product( 'Clerk Pin', '3' );
wp_update_post( [ 'ID' => $ids['clerk_pin'], 'post_author' => $ids['clerk'] ] );
// The clerk owns this variation, and not the hoodie it belongs to.
wp_update_post( [ 'ID' => $ids['hoodie_large'], 'post_author' => $ids['clerk'] ] );

foreach ( $ids as $name => $id ) {
	if ( ! is_int( $id ) || $id < 1 ) {
		WP_CLI::error( "The fixture could not make: {$name}" );
	}
}
update_option( 'fgcbg_e2e_ids', $ids, false );
WP_CLI::success( 'The shop is ready.' );
