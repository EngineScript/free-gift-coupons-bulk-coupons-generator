<?php
/**
 * Admin page rendering.
 *
 * @package FreeGiftCouponsBulkGenerator
 * @since   1.6.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders the plugin admin page.
 *
 * @since 1.6.0
 */
final readonly class FGCBG_Admin_Page {

	/**
	 * Constructor.
	 *
	 * @since 1.10.0
	 * @param FGCBG_Coupon_Expiry $expiry Expiry rules, which set the range of expiry dates.
	 */
	public function __construct( private FGCBG_Coupon_Expiry $expiry = new FGCBG_Coupon_Expiry() ) {
	}

	/**
	 * Render the admin page.
	 *
	 * @since 1.6.0
	 */
	public function render(): void {
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Free Gift Coupons Bulk Coupon Generator', 'free-gift-bulk-coupon-generator' ); ?></h1>
			<p><?php esc_html_e( 'Generate bulk free gift coupons that work with the Free Gift Coupons for WooCommerce plugin. These coupons are created with the proper data structure required for free gift functionality.', 'free-gift-bulk-coupon-generator' ); ?></p>

			<div class="fgcbg-admin-container">
				<div class="fgcbg-main-content">
					<?php $this->render_admin_form(); ?>
				</div>

				<div class="fgcbg-sidebar">
					<?php $this->render_admin_sidebar(); ?>
				</div>
			</div>

			<?php $this->render_admin_footer(); ?>
		</div>
		<?php
	}

	/**
	 * Render admin form.
	 *
	 * @since 1.0.0
	 * @since 1.7.0 Adds notices for a missing script and for missing script settings.
	 * @since 1.9.0 Adds a .csv download beside the .txt download.
	 * @since 1.10.0 Adds the expiry date field.
	 * @since 1.11.0 Adds a button that copies the codes, and its status message.
	 */
	private function render_admin_form(): void {
		?>
		<noscript>
			<div class="notice notice-error inline">
				<p><?php esc_html_e( 'The coupon generator needs JavaScript. Enable JavaScript in your browser and reload this page.', 'free-gift-bulk-coupon-generator' ); ?></p>
			</div>
		</noscript>

		<div id="fgcbg-config-error" class="notice notice-error inline fgcbg-config-error" role="alert" hidden>
			<p><?php esc_html_e( 'The coupon generator could not load its settings, so coupons cannot be generated. Reload this page. If the problem continues, contact your site administrator.', 'free-gift-bulk-coupon-generator' ); ?></p>
		</div>

		<form class="fgcbg-form">

			<table class="form-table" role="presentation">
				<?php $this->render_product_selection_field(); ?>
				<?php $this->render_coupon_count_field(); ?>
				<?php $this->render_coupon_prefix_field(); ?>
				<?php $this->render_coupon_code_length_field(); ?>
				<?php $this->render_coupon_expiry_date_field(); ?>
			</table>

			<p class="submit">
				<button type="submit" class="button button-primary">
					<?php esc_html_e( 'Generate Free Gift Coupons', 'free-gift-bulk-coupon-generator' ); ?>
				</button>
			</p>

			<div id="fgcbg-progress" class="fgcbg-progress" hidden>
				<div class="fgcbg-progress-track">
					<div id="fgcbg-progress-bar" class="fgcbg-progress-bar" role="progressbar" aria-label="<?php esc_attr_e( 'Coupon generation progress', 'free-gift-bulk-coupon-generator' ); ?>" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
				</div>
				<p id="fgcbg-progress-text" class="fgcbg-progress-text"></p>
			</div>

			<div id="fgcbg-results" class="fgcbg-results" hidden>
				<h2 id="fgcbg-results-heading"><?php esc_html_e( 'Generated Coupon Codes', 'free-gift-bulk-coupon-generator' ); ?></h2>
				<textarea id="fgcbg-generated-codes" class="large-text code" rows="10" readonly aria-labelledby="fgcbg-results-heading" aria-describedby="fgcbg-generated-codes-description"></textarea>
				<p id="fgcbg-generated-codes-description" class="description">
					<?php esc_html_e( 'One coupon code per line.', 'free-gift-bulk-coupon-generator' ); ?>
				</p>
				<p class="fgcbg-download-buttons">
					<button type="button" id="fgcbg-copy-codes" class="button">
						<?php esc_html_e( 'Copy codes', 'free-gift-bulk-coupon-generator' ); ?>
					</button>
					<button type="button" id="fgcbg-download-txt" class="button">
						<?php esc_html_e( 'Download .txt', 'free-gift-bulk-coupon-generator' ); ?>
					</button>
					<button type="button" id="fgcbg-download-csv" class="button">
						<?php esc_html_e( 'Download .csv', 'free-gift-bulk-coupon-generator' ); ?>
					</button>
					<span id="fgcbg-copy-status" class="fgcbg-copy-status" hidden></span>
				</p>
			</div>
		</form>
		<?php
	}

	/**
	 * Render product selection field.
	 *
	 * Uses WooCommerce's built-in AJAX product search (Select2) for scalability.
	 *
	 * @since 1.0.0
	 */
	private function render_product_selection_field(): void {
		?>
		<tr>
			<th scope="row">
				<label for="fgcbg_product_ids"><?php esc_html_e( 'Select Products', 'free-gift-bulk-coupon-generator' ); ?></label>
			</th>
			<td>
				<select class="wc-product-search fgcbg-product-search" multiple="multiple" id="fgcbg_product_ids" name="product_ids[]"
						data-placeholder="<?php esc_attr_e( 'Search for a product&hellip;', 'free-gift-bulk-coupon-generator' ); ?>"
						data-action="woocommerce_json_search_products_and_variations"
						data-allow_clear="true"
						aria-describedby="product-id-description">
				</select>
				<p class="description" id="product-id-description">
					<?php esc_html_e( 'Search and select one or more products that will be given as free gifts with the coupon.', 'free-gift-bulk-coupon-generator' ); ?>
				</p>
			</td>
		</tr>
		<?php
	}

	/**
	 * Render coupon count field.
	 *
	 * @since 1.0.0
	 */
	private function render_coupon_count_field(): void {
		?>
		<tr>
			<th scope="row">
				<label for="number_of_coupons"><?php esc_html_e( 'Number of Coupons', 'free-gift-bulk-coupon-generator' ); ?></label>
			</th>
			<td>
				<input type="number" name="number_of_coupons" id="number_of_coupons"
						class="regular-text" min="1" max="<?php echo esc_attr( (string) FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH ); ?>" value="10" required aria-describedby="coupon-count-description">
				<p class="description" id="coupon-count-description">
					<?php
					printf(
						/* translators: %d: Maximum number of coupons per run. */
						esc_html__( 'Enter the number of coupons to generate (maximum %d).', 'free-gift-bulk-coupon-generator' ),
						esc_html( (string) FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH )
					);
					?>
				</p>
				<div class="fgcbg-warning-box">
					<p class="fgcbg-warning-text">
						<span class="dashicons dashicons-warning fgcbg-warning-icon" aria-hidden="true"></span>
						<?php esc_html_e( 'Note: Coupons are generated in small batches, so a large run can take a while. Keep this page open until it finishes.', 'free-gift-bulk-coupon-generator' ); ?>
					</p>
				</div>
			</td>
		</tr>
		<?php
	}

	/**
	 * Render coupon prefix field.
	 *
	 * @since 1.0.0
	 */
	private function render_coupon_prefix_field(): void {
		?>
		<tr>
			<th scope="row">
				<label for="coupon_prefix"><?php esc_html_e( 'Coupon Prefix', 'free-gift-bulk-coupon-generator' ); ?></label>
			</th>
			<td>
				<input type="text" name="coupon_prefix" id="coupon_prefix"
						class="regular-text" maxlength="<?php echo esc_attr( (string) FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH ); ?>" placeholder="<?php esc_attr_e( 'e.g. gift', 'free-gift-bulk-coupon-generator' ); ?>" aria-describedby="coupon-prefix-description">
				<p class="description" id="coupon-prefix-description">
					<?php
					printf(
						/* translators: %d: Maximum prefix length. */
						esc_html__( 'Optional prefix for coupon codes (e.g. gift): up to %d letters and digits. Coupon codes are stored in lower case.', 'free-gift-bulk-coupon-generator' ),
						esc_html( (string) FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH )
					);
					?>
				</p>
			</td>
		</tr>
		<?php
	}

	/**
	 * Render generated coupon code length field.
	 *
	 * @since 1.6.0
	 */
	private function render_coupon_code_length_field(): void {
		?>
		<tr>
			<th scope="row">
				<label for="coupon_code_length"><?php esc_html_e( 'Random Code Length', 'free-gift-bulk-coupon-generator' ); ?></label>
			</th>
			<td>
				<input type="number" name="coupon_code_length" id="coupon_code_length"
						class="regular-text" min="<?php echo esc_attr( (string) FGCBG_Coupon_Generator::MIN_CODE_LENGTH ); ?>"
						max="<?php echo esc_attr( (string) FGCBG_Coupon_Generator::MAX_CODE_LENGTH ); ?>"
						value="<?php echo esc_attr( (string) FGCBG_Coupon_Generator::DEFAULT_CODE_LENGTH ); ?>"
						required aria-describedby="coupon-code-length-description">
				<p class="description" id="coupon-code-length-description">
					<?php
					printf(
						/* translators: 1: Minimum random code length, 2: Maximum random code length, 3: Maximum prefix length, 4: Maximum total coupon code length. */
						esc_html__( 'Number of random characters after the optional prefix (%1$d-%2$d characters). With a prefix of %3$d characters, the total coupon code is at most %4$d characters.', 'free-gift-bulk-coupon-generator' ),
						esc_html( (string) FGCBG_Coupon_Generator::MIN_CODE_LENGTH ),
						esc_html( (string) FGCBG_Coupon_Generator::MAX_CODE_LENGTH ),
						esc_html( (string) FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH ),
						esc_html( (string) ( FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH + FGCBG_Coupon_Generator::MAX_CODE_LENGTH ) )
					);
					?>
				</p>
			</td>
		</tr>
		<?php
	}

	/**
	 * Render the optional coupon expiry date field.
	 *
	 * Empty by default, so coupons do not expire unless a date is chosen, as
	 * with coupons created in WooCommerce. The earliest date is tomorrow in
	 * the site's time zone, because WooCommerce ends a coupon at 00:00 on its
	 * expiry date.
	 *
	 * @since 1.10.0
	 */
	private function render_coupon_expiry_date_field(): void {
		?>
		<tr>
			<th scope="row">
				<label for="coupon_expiry_date"><?php esc_html_e( 'Expiry Date', 'free-gift-bulk-coupon-generator' ); ?></label>
			</th>
			<td>
				<input type="date" name="coupon_expiry_date" id="coupon_expiry_date"
						min="<?php echo esc_attr( $this->expiry->get_earliest_date() ); ?>"
						max="<?php echo esc_attr( FGCBG_Coupon_Expiry::LATEST_DATE ); ?>"
						aria-describedby="coupon-expiry-date-description">
				<p class="description" id="coupon-expiry-date-description">
					<?php esc_html_e( 'Optional. The coupons expire at 00:00 on this date, in the site\'s time zone. Leave it empty for coupons that do not expire.', 'free-gift-bulk-coupon-generator' ); ?>
				</p>
			</td>
		</tr>
		<?php
	}

	/**
	 * Render admin sidebar.
	 *
	 * @since 1.0.0
	 * @since 1.10.0 Says that coupons do not expire unless a date is set.
	 */
	private function render_admin_sidebar(): void {
		?>
		<div class="fgcbg-info-box">
			<h2><?php esc_html_e( 'Information', 'free-gift-bulk-coupon-generator' ); ?></h2>
			<ul>
				<li>
					<?php
					printf(
						/* translators: %d: Maximum number of coupons per run. */
						esc_html__( 'Maximum %d coupons can be generated at once', 'free-gift-bulk-coupon-generator' ),
						esc_html( (string) FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH )
					);
					?>
				</li>
				<li><?php esc_html_e( 'Coupons do not expire unless you set an expiry date', 'free-gift-bulk-coupon-generator' ); ?></li>
				<li><?php esc_html_e( 'Each coupon can only be used once', 'free-gift-bulk-coupon-generator' ); ?></li>
				<li><?php esc_html_e( 'Coupons are set for individual use only', 'free-gift-bulk-coupon-generator' ); ?></li>
				<li><?php esc_html_e( 'Generated coupons appear in WooCommerce > Coupons', 'free-gift-bulk-coupon-generator' ); ?></li>
			</ul>
		</div>
		<?php
	}

	/**
	 * Render admin footer.
	 *
	 * @since 1.0.0
	 */
	private function render_admin_footer(): void {
		?>
		<div class="fgcbg-footer">
			<p class="fgcbg-repo-link">
				<a href="https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator" target="_blank" rel="noopener noreferrer">
					<?php esc_html_e( 'View on GitHub', 'free-gift-bulk-coupon-generator' ); ?>
					<span class="screen-reader-text"><?php esc_html_e( '(opens in a new tab)', 'free-gift-bulk-coupon-generator' ); ?></span>
				</a>
				|
				<a href="https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/issues" target="_blank" rel="noopener noreferrer">
					<?php esc_html_e( 'Report Issues', 'free-gift-bulk-coupon-generator' ); ?>
					<span class="screen-reader-text"><?php esc_html_e( '(opens in a new tab)', 'free-gift-bulk-coupon-generator' ); ?></span>
				</a>
			</p>
		</div>
		<?php
	}
}
