<?php
/**
 * Coupon expiry rules.
 *
 * @package FreeGiftCouponsBulkGenerator
 * @since   1.10.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Decides which expiry dates generated coupons can have.
 *
 * WooCommerce coupons do not expire unless an expiry date is set. WooCommerce
 * ends a coupon at 00:00 on its expiry date, in the site's time zone, and its
 * coupon screen takes the date with a four-digit year.
 *
 * @since 1.10.0
 */
final readonly class FGCBG_Coupon_Expiry {

	/**
	 * Latest expiry date: the last day of the year 9999, the latest date
	 * WooCommerce's coupon screen can show and save.
	 *
	 * @since 1.10.0
	 */
	public const string LATEST_DATE = '9999-12-31';

	/**
	 * Latest expiry time, as a UTC timestamp: 9999-12-31 00:00:00.
	 *
	 * WooCommerce sets no limit in days, but it drops a date it cannot build,
	 * which leaves a coupon with no expiry at all. Midnight UTC keeps the date
	 * inside the year 9999 in every site time zone.
	 *
	 * @since 1.8.0 In FGCBG_Coupon_Generator.
	 * @since 1.10.0 Moved here.
	 */
	private const int LATEST_TIMESTAMP = 253402214400;

	/**
	 * Check whether an expiry date can be given to new coupons.
	 *
	 * An empty string is usable and means the coupons do not expire. A date
	 * must be a real calendar date written as YYYY-MM-DD, no earlier than
	 * get_earliest_date() and no later than LATEST_DATE. A coupon that expires
	 * today could never be used, because it ended at 00:00.
	 *
	 * @since 1.10.0
	 * @param string $expiry_date Expiry date, or an empty string.
	 * @return bool True when the date is empty or can be used.
	 */
	public function is_usable_date( string $expiry_date ): bool {
		if ( '' === $expiry_date ) {
			return true;
		}

		$date = date_create_immutable_from_format( '!Y-m-d', $expiry_date );

		// Formatting the parsed date again refuses dates PHP would roll over, such as 2027-02-30.
		if ( false === $date || $date->format( 'Y-m-d' ) !== $expiry_date ) {
			return false;
		}

		// Dates written as YYYY-MM-DD with four-digit years sort as strings.
		return $expiry_date >= $this->get_earliest_date() && $expiry_date <= self::LATEST_DATE;
	}

	/**
	 * Get the earliest expiry date a new coupon can have: tomorrow, in the site's time zone.
	 *
	 * @since 1.10.0
	 * @return string Date as YYYY-MM-DD.
	 */
	public function get_earliest_date(): string {
		return current_datetime()->modify( '+1 day' )->format( 'Y-m-d' );
	}

	/**
	 * Get the expiry time a number of days from now.
	 *
	 * There is no limit in days, as WooCommerce has none; a time after the
	 * year 9999 is lowered to LATEST_TIMESTAMP.
	 *
	 * @since 1.10.0
	 * @param int $days Days until expiry.
	 * @return int|null UTC timestamp, or null for no expiry when $days is below 1.
	 */
	public function get_expiry_after_days( int $days ): ?int {
		if ( $days < 1 ) {
			return null;
		}

		$now        = current_datetime()->getTimestamp();
		$latest_day = max( 1, intdiv( self::LATEST_TIMESTAMP - $now, DAY_IN_SECONDS ) );

		return $now + ( min( $days, $latest_day ) * DAY_IN_SECONDS );
	}
}
