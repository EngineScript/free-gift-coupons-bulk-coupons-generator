<?php
/**
 * Prints what the shop has stored, as JSON, for the end-to-end tests.
 *
 * Usage: wp eval-file state.php coupon <code>...
 *        wp eval-file state.php order <id>
 *        wp eval-file state.php count
 *
 * @package FreeGiftCouponsBulkGenerator
 */

$what = array_shift( $args );

if ( 'coupon' === $what ) {
	$result = [];
	foreach ( $args as $code ) {
		$coupon = new WC_Coupon( $code );
		if ( 0 === $coupon->get_id() ) {
			$result[ $code ] = null;
			continue;
		}
		$result[ $code ] = [
			'id'             => $coupon->get_id(),
			'status'         => get_post_status( $coupon->get_id() ),
			'type'           => $coupon->get_discount_type(),
			'amount'         => (float) $coupon->get_amount(),
			'description'    => $coupon->get_description(),
			'individual_use' => $coupon->get_individual_use(),
			'usage_limit'    => $coupon->get_usage_limit(),
			'usage_count'    => $coupon->get_usage_count(),
			// In the site's time zone.
			'expires'        => $coupon->get_date_expires()?->format( 'Y-m-d H:i:s' ),
			// Pairs, because JSON would turn the numeric keys into strings or a list.
			'gifts'          => array_map(
				static fn ( mixed $id, mixed $gift ): array => [ $id, $gift ],
				array_keys( (array) $coupon->get_meta( '_wc_free_gift_coupon_data' ) ),
				array_values( (array) $coupon->get_meta( '_wc_free_gift_coupon_data' ) )
			),
			'free_shipping'  => $coupon->get_meta( '_wc_free_gift_coupon_free_shipping' ),
			'sync_ids'       => $coupon->get_meta( '_wc_fgc_product_sync_ids' ),
			'generated'      => $coupon->get_meta( '_fgcbg_generated' ),
			'product_ids'    => $coupon->get_meta( '_fgcbg_product_ids' ),
		];
	}
} elseif ( 'order' === $what ) {
	$order  = wc_get_order( (int) $args[0] );
	$result = [
		'status'  => $order->get_status(),
		'total'   => (float) $order->get_total(),
		'coupons' => $order->get_coupon_codes(),
		'items'   => array_map(
			static fn ( WC_Order_Item_Product $item ): array => [ $item->get_name(), $item->get_quantity(), (float) $item->get_total(), $item->get_variation_id() ],
			array_values( $order->get_items() )
		),
		'storage' => \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled() ? 'hpos' : 'posts',
	];
} else {
	$result = array_sum( (array) wp_count_posts( 'shop_coupon' ) );
}

echo wp_json_encode( $result ), "\n";
