<?php
/**
 * Admin page tests.
 *
 * @package FreeGiftCouponsBulkGenerator
 */

use PHPUnit\Framework\TestCase;

/**
 * Tests for the generator screen markup.
 */
final class AdminPageTest extends TestCase {

	/**
	 * Render the page and return its markup.
	 */
	private function render_page(): string {
		ob_start();
		( new FGCBG_Admin_Page() )->render();

		return (string) ob_get_clean();
	}

	/**
	 * Every element the admin script looks up by ID is present exactly once.
	 */
	public function test_page_contains_the_elements_the_script_uses(): void {
		$html = $this->render_page();

		foreach (
			array(
				'fgcbg_product_ids',
				'number_of_coupons',
				'coupon_prefix',
				'coupon_code_length',
				'coupon_expiry_date',
				'fgcbg-config-error',
				'fgcbg-progress',
				'fgcbg-progress-bar',
				'fgcbg-progress-text',
				'fgcbg-results',
				'fgcbg-generated-codes',
				'fgcbg-copy-codes',
				'fgcbg-copy-status',
				'fgcbg-download-txt',
				'fgcbg-download-csv',
			) as $element_id
		) {
			$this->assertSame( 1, substr_count( $html, 'id="' . $element_id . '"' ), sprintf( 'Expected exactly one element with ID "%s".', $element_id ) );
		}

		$this->assertStringContainsString( 'class="fgcbg-form"', $html );
		$this->assertStringContainsString( '<noscript>', $html );
	}

	/**
	 * The text beside the form names the limit, under headings that do not skip a level.
	 */
	public function test_page_ends_with_the_information_box(): void {
		$html = $this->render_page();

		$this->assertStringContainsString( '<h2>Information</h2>', $html );
		$this->assertStringContainsString( 'Maximum ' . FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH . ' coupons can be generated at once', $html );
		preg_match_all( '/<h([1-6])/', $html, $levels );
		$this->assertSame( array( '1', '2' ), array_values( array_unique( $levels[1] ) ) );
	}

	/**
	 * Field limits and defaults come from the generator constants.
	 */
	public function test_fields_use_the_generator_limits(): void {
		$html = $this->render_page();

		$this->assertStringContainsString( 'max="' . FGCBG_Coupon_Generator::MAX_COUPONS_PER_BATCH . '"', $html );
		$this->assertStringContainsString( 'maxlength="' . FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH . '"', $html );
		$this->assertStringContainsString( 'min="' . FGCBG_Coupon_Generator::MIN_CODE_LENGTH . '"', $html );
		$this->assertStringContainsString( 'max="' . FGCBG_Coupon_Generator::MAX_CODE_LENGTH . '"', $html );
		$this->assertStringContainsString( 'value="' . FGCBG_Coupon_Generator::DEFAULT_CODE_LENGTH . '"', $html );
	}

	/**
	 * The longest prefix is named under the prefix field, where a longer one is cut.
	 */
	public function test_prefix_field_names_its_limit(): void {
		$html = $this->render_page();

		$this->assertSame( 1, preg_match( '/<p class="description" id="coupon-prefix-description">(.*?)<\/p>/s', $html, $matches ) );
		$this->assertStringContainsString( 'up to ' . FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH . ' letters and digits', $matches[1] );
		$this->assertStringContainsString( 'With a prefix of ' . FGCBG_Coupon_Generator::MAX_PREFIX_LENGTH . ' characters, the total coupon code is at most 32 characters.', $html );
	}

	/**
	 * Every link that opens a new tab says so to screen reader users.
	 */
	public function test_links_say_that_they_open_a_new_tab(): void {
		$html = $this->render_page();

		$this->assertSame( 2, substr_count( $html, 'target="_blank"' ) );
		$this->assertSame( 2, preg_match_all( '/<a [^>]*target="_blank"[^>]*>[^<]*<span class="screen-reader-text">\(opens in a new tab\)<\/span>\s*<\/a>/', $html ) );
	}

	/**
	 * The button has WordPress's own classes, and the table around the fields is not announced as one.
	 */
	public function test_form_uses_the_look_of_the_admin(): void {
		$html = $this->render_page();

		$this->assertStringContainsString( '<button type="submit" class="button button-primary">', $html );
		$this->assertStringContainsString( '<table class="form-table" role="presentation">', $html );
	}

	/**
	 * The expiry date is an optional date field, empty by default, from tomorrow to the year 9999.
	 */
	public function test_expiry_date_field_is_optional_and_empty(): void {
		$GLOBALS['fgcbg_test_current_time'] = '2026-12-10 12:00:00';

		try {
			$html = $this->render_page();
		} finally {
			unset( $GLOBALS['fgcbg_test_current_time'] );
		}

		$this->assertSame( 1, preg_match( '/<input type="date" name="coupon_expiry_date" id="coupon_expiry_date"[^>]*>/', $html, $matches ) );
		$field = $matches[0];

		$this->assertStringContainsString( 'min="2026-12-11"', $field );
		$this->assertStringContainsString( 'max="' . FGCBG_Coupon_Expiry::LATEST_DATE . '"', $field );
		$this->assertStringContainsString( 'aria-describedby="coupon-expiry-date-description"', $field );
		$this->assertStringNotContainsString( 'value=', $field );
		$this->assertStringNotContainsString( 'required', $field );
		$this->assertStringContainsString( 'Leave it empty for coupons that do not expire.', $html );
		$this->assertStringContainsString( 'Coupons do not expire unless you set an expiry date', $html );
		$this->assertStringNotContainsString( '1 year', $html );
	}

	/**
	 * The settings-error notice ships hidden; the script reveals it when needed.
	 */
	public function test_settings_error_notice_is_hidden_by_default(): void {
		$this->assertMatchesRegularExpression( '/<div id="fgcbg-config-error"[^>]*\shidden>/', $this->render_page() );
	}

	/**
	 * The results offer a copy button first, as a button that does not submit
	 * the form, followed by a hidden message area for its result.
	 */
	public function test_results_offer_a_copy_button_with_a_hidden_message(): void {
		$html = $this->render_page();

		$this->assertMatchesRegularExpression( '/<button type="button" id="fgcbg-copy-codes" class="button">\s*Copy codes\s*<\/button>\s*<button type="button" id="fgcbg-download-txt"/', $html );
		$this->assertMatchesRegularExpression( '/<span id="fgcbg-copy-status" class="fgcbg-copy-status" hidden><\/span>/', $html );
	}

	/**
	 * The results offer a .txt and a .csv download, as buttons that do not submit the form.
	 */
	public function test_results_offer_txt_and_csv_downloads(): void {
		$html = $this->render_page();

		foreach ( array( 'txt', 'csv' ) as $format ) {
			$this->assertMatchesRegularExpression(
				'/<button type="button" id="fgcbg-download-' . $format . '" class="button">\s*Download \.' . $format . '\s*<\/button>/',
				$html
			);
		}
	}
}
