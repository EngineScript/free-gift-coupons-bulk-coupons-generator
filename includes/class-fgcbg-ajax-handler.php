<?php
/**
 * AJAX request handling.
 *
 * @package FreeGiftCouponsBulkGenerator
 * @since   1.6.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Handles admin AJAX requests for coupon generation.
 *
 * @since 1.6.0
 */
final readonly class FGCBG_Ajax_Handler {

	/**
	 * Capability required to mint generated coupons.
	 *
	 * @since 1.6.0
	 */
	public const string GENERATE_COUPONS_CAPABILITY = 'publish_shop_coupons';

	/**
	 * Default number of coupons generated per AJAX request.
	 *
	 * @since 1.6.0
	 */
	public const int DEFAULT_BATCH_SIZE = 10;

	/**
	 * Constructor.
	 *
	 * @since 1.6.0
	 * @since 1.10.0 Adds the expiry rules.
	 * @param FGCBG_Coupon_Generator $generator Coupon generator.
	 * @param FGCBG_Coupon_Expiry    $expiry    Expiry rules.
	 */
	public function __construct( private FGCBG_Coupon_Generator $generator, private FGCBG_Coupon_Expiry $expiry = new FGCBG_Coupon_Expiry() ) {
	}

	/**
	 * Register AJAX hooks.
	 *
	 * @since 1.6.0
	 */
	public function register_hooks(): void {
		add_action( 'wp_ajax_fgcbg_generate_batch', [ $this, 'generate_batch' ] );
	}

	/**
	 * Handle AJAX batch coupon generation.
	 *
	 * This is the one place that reads request values from $_POST, directly
	 * after the nonce and capability checks.
	 *
	 * @since 1.6.0
	 * @since 1.10.0 Reads the optional `coupon_expiry_date` (YYYY-MM-DD) and
	 *               refuses a date that cannot be used.
	 * @SuppressWarnings("PHPMD.Superglobals")
	 */
	public function generate_batch(): never {
		check_ajax_referer( 'fgcbg_ajax_nonce', 'nonce' );

		// phpcs:ignore WordPress.WP.Capabilities.Undetermined -- The constant holds the WooCommerce capability 'publish_shop_coupons'.
		if ( ! current_user_can( self::GENERATE_COUPONS_CAPABILITY ) ) {
			wp_send_json_error( [ 'message' => __( 'You do not have permission to generate coupons.', 'free-gift-bulk-coupon-generator' ) ], 403 );
		}

		if ( ! FGCBG_Dependencies::has_free_gift_coupon_type() ) {
			wp_send_json_error(
				[
					'message' => __( 'Free Gift Coupons for WooCommerce must be active before generating free gift coupons.', 'free-gift-bulk-coupon-generator' ),
				],
				400
			);
		}

		// The nonce is verified above. Request values are read here and nowhere else.
		$product_ids   = $this->to_absint_list( isset( $_POST['product_ids'] ) ? wp_unslash( $_POST['product_ids'] ) : [] ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Each scalar value is passed through absint() in to_absint_list().
		$batch_size    = $this->to_batch_size( isset( $_POST['batch_size'] ) ? wp_unslash( $_POST['batch_size'] ) : null ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Passed through absint() in to_batch_size() after a string check.
		$coupon_prefix = $this->to_text( isset( $_POST['coupon_prefix'] ) ? wp_unslash( $_POST['coupon_prefix'] ) : '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Passed through sanitize_text_field() in to_text() after a string check.
		$code_length   = $this->to_code_length( isset( $_POST['coupon_code_length'] ) ? wp_unslash( $_POST['coupon_code_length'] ) : null ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Passed through absint() in to_code_length() after a string check.
		$expiry_date   = $this->to_text( wp_unslash( $_POST['coupon_expiry_date'] ?? '' ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Passed through sanitize_text_field() in to_text() after a string check.

		$this->require_usable_products( $product_ids );
		$this->require_usable_expiry_date( $expiry_date );

		$result = $this->generator->generate_coupon_batch( $product_ids, $batch_size, $coupon_prefix, $code_length, $expiry_date );

		if ( $result['generated'] < 1 ) {
			wp_send_json_error(
				[
					'message' => __( 'No coupons could be created. If the selected products are valid, check WooCommerce > Status > Logs for details.', 'free-gift-bulk-coupon-generator' ),
				],
				500
			);
		}

		wp_send_json_success( $this->add_purchasability_warning( $result, $product_ids ) );
	}

	/**
	 * Add a warning to the response when a gift product is not purchasable.
	 *
	 * The coupons are still created, as Free Gift Coupons for WooCommerce
	 * saves such a gift with a warning of its own.
	 *
	 * @since 1.7.0
	 * @param array{generated:int, codes:array<int, string>} $result      Generation result.
	 * @param array<int>                                     $product_ids Selected product IDs.
	 * @return array{generated:int, codes:array<int, string>, warning?:string} Result, with `warning` when needed.
	 */
	private function add_purchasability_warning( array $result, array $product_ids ): array {
		$product_names = $this->generator->get_unpurchasable_product_names( $product_ids );

		if ( ! empty( $product_names ) ) {
			$result['warning'] = sprintf(
				/* translators: %s: List of gift product names. */
				__( 'These gift products are not purchasable and cannot be gifted until they are published, in stock, and have a price: %s.', 'free-gift-bulk-coupon-generator' ),
				wp_sprintf( '%l', $product_names )
			);
		}

		return $result;
	}

	/**
	 * End the request with an error unless the selected products can be used.
	 *
	 * The whole request is refused when any one product cannot be used, so a
	 * coupon is never created for fewer gifts than were selected.
	 *
	 * @since 1.7.0
	 * @param array<int> $product_ids Product IDs selected for free gift coupon generation.
	 */
	private function require_usable_products( array $product_ids ): void {
		if ( empty( $product_ids ) ) {
			wp_send_json_error( [ 'message' => __( 'Please select at least one product.', 'free-gift-bulk-coupon-generator' ) ], 400 );
		}

		if ( count( $product_ids ) > FGCBG_Coupon_Generator::MAX_GIFT_PRODUCTS ) {
			wp_send_json_error(
				[
					'message' => sprintf(
						/* translators: %d: Maximum number of gift products per coupon. */
						__( 'Please select no more than %d products.', 'free-gift-bulk-coupon-generator' ),
						FGCBG_Coupon_Generator::MAX_GIFT_PRODUCTS
					),
				],
				400
			);
		}

		if ( ! $this->current_user_can_edit_products( $product_ids ) ) {
			wp_send_json_error( [ 'message' => __( 'You do not have permission to generate coupons for one or more selected products.', 'free-gift-bulk-coupon-generator' ) ], 403 );
		}

		if ( ! $this->generator->are_products_usable( $product_ids ) ) {
			wp_send_json_error( [ 'message' => __( 'One or more selected products are not available. Remove any product that is in the trash or has been deleted, then try again.', 'free-gift-bulk-coupon-generator' ) ], 400 );
		}
	}

	/**
	 * End the request with an error unless the expiry date can be used.
	 *
	 * A date that cannot be read is refused rather than ignored, so a mistyped
	 * date never yields coupons that do not expire.
	 *
	 * @since 1.10.0
	 * @param string $expiry_date Requested expiry date, or an empty string for none.
	 */
	private function require_usable_expiry_date( string $expiry_date ): void {
		if ( ! $this->expiry->is_usable_date( $expiry_date ) ) {
			wp_send_json_error( [ 'message' => __( 'Please enter an expiry date after today, or leave the expiry date empty for coupons that do not expire.', 'free-gift-bulk-coupon-generator' ) ], 400 );
		}
	}

	/**
	 * Check whether the current user can edit every selected product.
	 *
	 * A selected variation also needs its parent product, because the coupon
	 * gifts the parent too, and WooCommerce does not check who owns the parent
	 * when the capability is checked on the variation alone.
	 *
	 * @since 1.6.0
	 * @since 1.11.1 Also checks the parent product of each selected variation.
	 * @param array<int> $product_ids Product IDs selected for free gift coupon generation.
	 * @return bool True when the current user can edit all selected products and their parents.
	 */
	private function current_user_can_edit_products( array $product_ids ): bool {
		$checked_ids = array_unique( array_merge( $product_ids, $this->generator->get_parent_ids( $product_ids ) ) );

		foreach ( $checked_ids as $product_id ) {
			if ( ! current_user_can( 'edit_product', $product_id ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Convert an unslashed request value to sanitized text.
	 *
	 * Request values are strings or arrays. Anything that is not a string
	 * yields an empty string.
	 *
	 * @since 1.7.0
	 * @param mixed $value Unslashed request value.
	 * @return string Sanitized text value.
	 */
	private function to_text( mixed $value ): string {
		return is_string( $value ) ? sanitize_text_field( $value ) : '';
	}

	/**
	 * Convert an unslashed request value to a list of unique positive integers.
	 *
	 * Nested arrays and other non-scalar entries are dropped. The
	 * lowest integer is raised by one first: its absolute value does not fit an
	 * integer, so absint() returns a float for it before WordPress 7.2.
	 *
	 * @since 1.7.0
	 * @param mixed $value Unslashed request value.
	 * @return array<int>
	 */
	private function to_absint_list( mixed $value ): array {
		$ids = array_map(
			static fn ( mixed $item ): int => is_scalar( $item ) ? absint( max( -PHP_INT_MAX, (int) $item ) ) : 0,
			(array) $value
		);

		return array_values( array_unique( array_filter( $ids ) ) );
	}

	/**
	 * Convert an unslashed request value to a bounded batch size.
	 *
	 * A value that is not a string yields the default batch size. absint()
	 * returns a float in one case only: the lowest integer, whose absolute
	 * value does not fit an integer. It is bounded like any other value that
	 * is too large, so min() returns the integer maximum.
	 *
	 * @since 1.7.0
	 * @param mixed $value Unslashed request value: the requested number of coupons for this request.
	 */
	private function to_batch_size( mixed $value ): int {
		$batch_size = is_string( $value ) ? absint( $value ) : self::DEFAULT_BATCH_SIZE;

		if ( $batch_size < 1 ) {
			return self::DEFAULT_BATCH_SIZE;
		}

		return min( $batch_size, FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH );
	}

	/**
	 * Convert an unslashed request value to a bounded random coupon code length.
	 *
	 * A value that is not a string yields the default length. absint() returns
	 * a float only for the lowest integer, as in to_batch_size(), and min()
	 * then returns the integer maximum.
	 *
	 * @since 1.7.0
	 * @param mixed $value Unslashed request value: the requested random code length.
	 */
	private function to_code_length( mixed $value ): int {
		$code_length = is_string( $value ) ? absint( $value ) : FGCBG_Coupon_Generator::DEFAULT_CODE_LENGTH;

		return max(
			FGCBG_Coupon_Generator::MIN_CODE_LENGTH,
			min( FGCBG_Coupon_Generator::MAX_CODE_LENGTH, $code_length )
		);
	}
}
