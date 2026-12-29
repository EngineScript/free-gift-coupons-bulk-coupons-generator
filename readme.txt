=== Free Gift Coupons Bulk Coupon Generator ===
Contributors: enginescript
Tags: woocommerce, coupons, bulk, free-gifts, gift-coupons
Requires at least: 7.0
Tested up to: 7.2
Stable tag: 1.11.2
Requires PHP: 8.3
License: GPL v3 or later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Bulk-generate free gift coupons that work with the Free Gift Coupons for WooCommerce plugin and use the proper free gift data structure.

== Description ==

Free Gift Coupons Bulk Coupon Generator is a specialized WordPress plugin designed to work specifically with the **Free Gift Coupons for WooCommerce** plugin. It generates bulk free gift coupons with the correct data structure required by that plugin.

**IMPORTANT**: This plugin requires the Free Gift Coupons for WooCommerce plugin to function properly. The Free Gift Coupons plugin can be purchased at https://woocommerce.com/products/free-gift-coupons/

The plugin creates coupons with the proper `$gift_info` array structure required by the Free Gift Coupons plugin, ensuring compatibility where other bulk coupon generators fail.

Key features:
* **Free Gift Compatibility**: Specifically designed for the Free Gift Coupons for WooCommerce plugin
* **Bulk Generation**: Create up to 100 free gift coupons at once with AJAX batch processing
* **AJAX Product Search**: WooCommerce Select2-powered search - scales to any catalog size
* **Progress Bar**: Real-time progress feedback during generation to reduce timeout risk
* **Multi-Product Support**: Select up to 20 products as free gifts in a single coupon
* **Proper Data Structure**: Creates `$gift_info` arrays with correct product and variation ID mapping
* **Custom Prefixes**: Add alphanumeric prefixes to coupon codes for easy organization
* **Optional Expiry Date**: Coupons do not expire unless you choose an expiry date, as with coupons created in WooCommerce
* **Generated Code Export**: View generated codes one per line, copy them all to the clipboard with one button, and download them as a `.txt` file or a `.csv` file (one code per row, no heading row)
* **Security First**: CSRF protection, input sanitization, output escaping, and capability checks
* **User-Friendly Interface**: Clean, responsive admin interface with real-time validation
* **Batch Processing**: Coupons are generated in requests of 10
* **Internationalization Ready**: All interface text is translatable, and a translation template is included
* **Clean Uninstall**: Leaves generated coupons intact so active promotions are not broken

Perfect for:
* Promotional campaigns with product-specific free gifts
* Bulk coupon creation for marketing events
* Educational platforms offering course-specific discounts
* E-commerce stores needing organized coupon management

This plugin is built with security as the top priority, implementing multiple layers of protection against common vulnerabilities while maintaining excellent performance and user experience.

== Installation ==

1. Purchase and install the Free Gift Coupons for WooCommerce plugin from https://woocommerce.com/products/free-gift-coupons/
2. Download the plugin zip file from the latest release at https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/releases/latest and upload it under Plugins -> Add New Plugin -> Upload Plugin. Install from the release zip file, not from a copy of the repository, which also holds development files.
3. Activate the plugin through the 'Plugins' screen in WordPress.
4. Ensure WooCommerce is installed and activated.
5. Navigate to WooCommerce -> Coupon Generator or Marketing -> Coupon Generator in your WordPress admin. A user who can publish coupons but cannot open the WooCommerce menu finds it at Coupons -> Coupon Generator.
6. Select products, set the number of coupons, optionally add a custom prefix and an expiry date, and click "Generate Free Gift Coupons".

== Frequently Asked Questions ==

= What are the system requirements? =

* WordPress 7.0 or higher
* WooCommerce 10.8 or higher, installed and activated
* Free Gift Coupons for WooCommerce plugin (required - purchase at https://woocommerce.com/products/free-gift-coupons/)
* PHP 8.3 or higher
* A user who can publish coupons and edit the selected products (Administrators and Shop Managers by default)

= How many coupons can I generate at once? =

Up to 100 coupons per run. The screen sends a run to the server in requests of 10 and shows progress as it goes. The server limits each request to 100 coupons; it does not limit how many runs a user starts.

= Can I customize the coupon codes? =

Yes! You can add a custom prefix to all generated coupon codes. Prefixes are alphanumeric, limited to 8 characters, and are added directly before the random code without a separator. You can also set the length of the random part from 8 to 24 characters (12 by default). Codes are stored in lower case, and WooCommerce accepts them in any letter case.

= Do the generated coupons expire? =

Not unless you choose an expiry date, as with coupons created in WooCommerce. With a date, the coupons expire at 00:00 on that date in the site's time zone, as WooCommerce coupons do. The earliest date is tomorrow.

= Are the generated coupons secure? =

Coupon codes are drawn with WordPress's `wp_rand()`, which uses PHP's cryptographic random source, from lower-case letters and digits without the look-alike characters i, l, o, 0, and 1. Each code is checked against existing coupons before it is saved. The default of 12 random characters is much harder to guess than the minimum of 8.

= Which products are included as free gifts? =

You can select up to 20 products or variations when generating coupons. Those selected items are stored in the free gift metadata used by the Free Gift Coupons for WooCommerce plugin. A request is refused if a selected product is in the trash.

= What discount type is used for generated coupons? =

The plugin generates free gift coupons that work with the Free Gift Coupons for WooCommerce plugin. These coupons provide free products rather than percentage or fixed amount discounts.

= Is the plugin translation-ready? =

Yes, the plugin includes a .pot file and is fully prepared for translation into any language.

= How do I uninstall the plugin? =

Deactivate and delete the plugin through the WordPress admin. Generated coupons are intentionally left in place because they may still be active on the site.

= Can developers extend the plugin? =

Yes! The plugin provides three actions and three filters around coupon generation. They are described in README.md in the GitHub repository.

== License ==

This plugin is licensed under the GPL v3 or later.

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.

== Changelog ==

= Unreleased =

**Changed:**

* After a run, the message, the codes, and the copy and download buttons are on the screen together. Before, the page scrolled up to a message above the form.
* The Generate button has the size and the colors of the other WordPress buttons.
* Messages appear faster, and the progress bar stands still for people who ask their system for less motion.

**Fixed:**

* A run starts with an empty bar and its own numbers, and the words beside the bar say when it finished or stopped.
* The message after a run no longer says "1 coupons".
* The text under the prefix field says that a prefix has up to 8 letters and digits.
* On a screen 320 pixels wide, the form stays inside its card and the page no longer scrolls sideways.
* Links that open a new tab say so to screen reader users.
* The colored edges, the spacing, and the progress bar follow the reading direction in right-to-left languages.
* Every coupon of a run is made from the choices the run started with, and the form is locked until the run ends. Before, a change during the run gave the later coupons other gifts, codes, or expiry dates.
* The names of selected products wrap inside the product field instead of being cut off.
* Long messages, such as the list of products that cannot be gifted yet, are shown in full.

= 1.11.2 =

**Fixed:**

* The "Information" heading beside the form no longer skips a heading level, for screen reader users.

= 1.11.1 =

**Security:**

* A selected product variation is refused unless the user can also edit its parent product, which the coupon gifts as well.

**Changed:**

* Tested with WooCommerce 11.4.

**Fixed:**

* A request with the lowest possible integer as a product ID is refused instead of stopping with a PHP error on WordPress 7.0 and 7.1.

= 1.11.0 =

**Added:**

* A Copy codes button beside the downloads copies every generated code to the clipboard. Where the browser does not allow copying, the codes are selected so they can be copied with the keyboard.

= 1.10.0 =

**Added:**

* The generator screen has an optional expiry date. Generated coupons expire at 00:00 on that date in the site's time zone, as WooCommerce coupons do.
* The generator is also listed at Marketing -> Coupon Generator, beside WooCommerce's coupons.

**Changed:**

* Generated coupons no longer expire after one year by default; like coupons created in WooCommerce, they do not expire unless an expiry date is set. The `fgcbg_coupon_expiry_days` filter now defaults to 0, and a value below 1 means no expiry.

= 1.9.0 =

**Added:**

* The generated codes can now be downloaded as a `.csv` file, one code per row with no heading row, as well as a `.txt` file.

**Changed:**

* Raise the minimum PHP version to 8.3, which WooCommerce requires.
* "Tested up to" is declared only in `readme.txt`, not in the plugin header, as Plugin Check requires.
* The code uses PHP 8 forms (short arrays, a `readonly` AJAX handler class, an arrow function, a first-class callable) and the admin script uses `replaceAll()`; behavior is unchanged.
* The admin stylesheet follows WordPress's CSS coding standards; it looks the same.

= 1.8.0 =

**Changed:**

* The release ZIP no longer contains `README.md`, `CHANGELOG.md`, or any other Markdown file; `readme.txt` carries the description and the changelog. The package check applies the file rules of the WordPress.org plugin directory.
* Added a `.distignore` and `git archive` export rules; the release workflow, `.distignore`, and `git archive` produce the same files.
* PHPStan now runs at level `max` and Psalm at error level 2. A filter that returns an object for a coupon limit no longer raises a PHP warning; results are unchanged.
* A batch size or code length that is sent as a list now counts as absent, so the defaults apply. The screen never sends a list.
* The admin script and stylesheet URLs are built from the new `FGCBG_PLUGIN_FILE` constant; `FGCBG_PLUGIN_URL` is still defined.
* `fgcbg_coupon_expiry_days` has no maximum in days, as WooCommerce has none; an expiry after the year 9999, the latest year WooCommerce's coupon screen accepts, is lowered to that year.
* A user who can publish coupons but cannot open the WooCommerce menu now finds the generator at Coupons -> Coupon Generator.

**Fixed:**

* Keyboard focus returns to the generate button when a run ends.
* A hand-made request whose batch size or code length was the lowest possible integer ended in a PHP error; the value is now bounded.
* The release ZIP now includes `uninstall.php`. It still removes nothing; generated coupons are kept.

= 1.7.0 =

**Security:**

* Coupon-generation requests now use the WordPress-provided admin AJAX URL from `admin_url()` instead of a hardcoded relative endpoint.
* Changed coupon generator access checks from the broad WooCommerce management capability to WooCommerce's coupon publishing capability before allowing free-gift coupon creation.
* The random part of each coupon code is now drawn uniformly with `wp_rand()` from lower-case letters and digits without look-alike characters, and can no longer be changed by `random_password` filters.
* The default random code length is now 12 characters instead of 8.
* A request is refused when a selected product is in the trash or is not a product, or when more than 20 products are selected. Draft and other unpurchasable products are still accepted, with a warning naming them.
* The translated submenu title is now escaped.

**Changed:**

* Refactored the admin script to use native DOM APIs, `fetch()`, `URLSearchParams`, async batch generation, and class-based controller organization for a modern browser baseline.
* Removed the plugin's direct jQuery dependency and deferred the standalone admin script. The script depends on WooCommerce's enhanced select and on `wp-a11y`.
* Hardened runtime JavaScript configuration with WordPress-managed script data.
* Simplified client-side validation so the first invalid field is tracked through a single validation list.
* Raised the minimum supported WordPress version from 6.8 to 7.0.
* Tested up to WordPress 7.1.
* Generated coupons now also store the free-shipping and quantity-sync settings that Free Gift Coupons for WooCommerce saves with every coupon, set to its defaults.
* Prefer WordPress datetime APIs for generated coupon expiry calculations.
* Added VIPWPCS to Composer development dependencies for local standards testing.
* Declared WooCommerce as a required plugin, added `WC requires at least: 10.8` and `WC tested up to: 11.1`, and declared compatibility with WooCommerce High-Performance Order Storage.
* Dependency notices are now shown only to users who can activate plugins, or to anyone on the generator screen.
* Generated coupon descriptions no longer end with "(Batch n/m)".
* `fgcbg_before_coupon_generation` and `fgcbg_after_coupon_generation` now receive the validated list of product IDs.
* A request that creates no coupons now returns an error with an explanation instead of a success response with zero coupons.
* Request values are read in one place, directly after the nonce and capability checks.
* Removed the 0.1 second pause after every fiftieth coupon.
* The coupon count and code length fields no longer rewrite themselves on every keystroke; they are brought into range when the field is left.
* Error notices stay until the next attempt, only one notice is shown at a time, and errors and completion are announced to screen readers.
* The admin script and styles are loaded by the hook suffix WordPress returns for the generator screen instead of a hardcoded name.
* The page now says so when JavaScript is disabled or the script settings could not be loaded.
* When a response cannot be read, the message now says that coupons may have been created.
* When the session or the page's security token has expired, the screen now asks you to reload the page.
* The coupon prefix field now shows the prefix in lower case, the way coupon codes are stored.
* Interface text no longer warns about PHP timeouts, which applied to single-request generation. The note under the coupon count now says that coupons are generated in small batches and to keep the page open.
* The sidebar now says that coupons expire after 1 year "by default", because the period can be changed with a filter.
* The prefix field's placeholder text is now translatable.
* Corrected the documentation: menu location, WooCommerce requirement, capabilities, hook arguments, default code length, and the per-run limit, which the server does not enforce across requests.
* Regenerated the translation template.

**Fixed:**

* Removed a useless conditional in admin form validation reported by static analysis.
* Load bootstrap class files with analyzer-resolvable paths. The `FGCBG_PLUGIN_PATH` constant is still defined.
* The Free Gift Coupons check no longer runs on `plugins_loaded`, where it loaded WooCommerce translations too early and could report the dependency as missing.
* An error thrown by a `fgcbg_coupon_generated` callback no longer causes a saved coupon to be reported as failed and replaced.
* A coupon that WooCommerce did not save is no longer reported as generated.
* Coupon generation errors are now written to the WooCommerce log on every site, not only when `WP_DEBUG` is enabled.
* The coupon prefix is confirmed to be a string before it is sanitized.
* The WooCommerce admin stylesheet, which carries the product search styles, is now loaded on the generator screen, before the plugin's own stylesheet.
* Typing a two-digit code length such as 12 no longer ends up as 24.
* The highlight on an invalid field is no longer removed when the field receives focus; invalid fields are marked with `aria-invalid`.
* Success notices no longer accumulate across runs.
* The generated-codes text area and the progress bar now have accessible names.
* The "many coupons" caution text now meets the WCAG AA contrast ratio.
* A filter that returns a number too large for an integer no longer causes a PHP 8.5 warning.
* The entrance animation no longer applies to success notices from WordPress or other plugins.

= 1.6.0 =

**Added:**

* AJAX batch coupon generation with real-time progress bar - eliminates timeout risks.
* WooCommerce Select2 AJAX product search - scales to unlimited catalog sizes.
* CSS custom properties for all colors.
* `aria-describedby` attributes on all form fields for accessibility.
* i18n-safe list formatting with `wp_sprintf()`.
* All JavaScript strings provided via WordPress script configuration data.
* Named class constants for all important generation limits.

**Changed:**

* Renamed plugin from "WC Free Gift Coupons Bulk Coupon Generator" to "Free Gift Coupons Bulk Coupon Generator". Updated all prefixes from `scg_`/`SCG_` to `fgcbg_`/`FGCBG_`. **Breaking change** for external code using old hooks/filters/constants.
* Split single-file architecture into dedicated classes under `includes/`.
* Modernized JavaScript to ESNext (`const`/`let`, arrow functions, template literals, optional chaining, nullish coalescing).
* Replaced anonymous hook closures with named methods (unhookable by other plugins).
* Rewrote CSS with tab indentation, alphabetical property ordering per WordPress Coding Standards.
* Complete PHPDoc with `@since`, `@param`, `@return` on all classes, properties, constants, and methods.

**Fixed:**

* CSRF vulnerability in `admin_init()` - now replaced by AJAX `check_ajax_referer()`.
* XSS in success notice - properly escaped `sprintf()` output.
* Parse error from missing `catch` block in `create_single_coupon()`.
* Error logging now uses `$exception->getMessage()` instead of useless `$exception->getCode()`.
* Removed all inline styles from PHP and JavaScript.
* Updated `composer.json` wordpress-stubs from `^6.8` to `^6.9`.

**Removed:**

* Static product dropdown cache (`get_products_for_dropdown()`, `invalidate_product_cache()`). Replaced by WooCommerce AJAX search.
* Synchronous form POST (`admin_init()`, `handle_coupon_generation()`). All generation via AJAX.
* Product cache transient cleanup from `uninstall.php`.

= 1.5.1 =
* **Double-Escaping Fix**: Fixed product names being double-escaped in the dropdown and success notices.
* **Rate Limiting Fix**: Validation errors no longer lock users out for 5 minutes.
* **Naming Collision Protection**: Added constant definition guards and renamed uninstall helper function.
* **Implemented Filter**: The `fgcbg_coupon_code_length` filter now works as documented.
* **Code Cleanup**: Removed dead AJAX localization code, misplaced security headers, and redundant nonce check.
* **Version Sync**: Synchronized version numbers across all project files.
* **FAQ Fix**: Corrected inaccurate reference to `wp_generate_password()` in FAQ.

= 1.5.0 =
* **Plugin Initialization**: Fixed plugin load order by moving initialization to `plugins_loaded` hook instead of immediate global scope execution. This prevents potential conflicts with WooCommerce and ensures all dependencies are properly loaded before initialization.
* **PHPStan Compatibility**: Fixed PHPStan errors including type casting for `esc_html()` and added proper annotations for WooCommerce class types.
* **Code Style and Documentation**: Addressed multiple code style issues, including whitespace, alignment, and indentation, to improve readability and maintainability.
* **PHPDoc Blocks**: Added comprehensive PHPDoc blocks to all functions, ensuring all parameters and return values are clearly documented.
* **Trailing Whitespace**: Removed trailing whitespace from PHP files to comply with coding standards.
* **Code Quality Comments**: Added comprehensive comments addressing Codacy false positives specific to WordPress development environment.

= 1.4.0 =
* **BREAKING**: Fixed text domain to use only lowercase letters and hyphens as required by WordPress standards.
* **Security Fix**: Added proper nonce verification in admin_init to prevent unauthorized form processing.
* **Improvement**: Removed deprecated load_plugin_textdomain() call as WordPress automatically handles translations for plugins hosted on WordPress.org.
* **Improvement**: Updated all repository links to use lowercase format.
* **Testing**: Added helper function for plugin load testing to improve compatibility with testing frameworks.
* **Code Quality Comments**: Added comprehensive comments addressing Codacy false positives specific to WordPress development environment.

= 1.3.0 =
* **Security Enhancement**: Replaced `wp_rand()` with `random_int()` for cryptographically secure coupon code generation.
* **Security Enhancement**: Removed redundant nonce verification in `admin_init` to streamline security checks.
* **Bug Fix**: Corrected the transient key in `uninstall.php` to ensure proper cleanup of cached data upon plugin removal.
* **Code Refinement**: Removed unused `fgbcg_admin_menu()` function to improve code maintainability.

= 1.2.0 =
* **Security Enhancement**: Implemented comprehensive security audit and hardening.
* **Security Enhancement**: Added `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` headers.
* **Security Enhancement**: Enhanced input sanitization and validation to prevent XSS and other injection attacks.
* **Security Enhancement**: Implemented rate limiting to prevent abuse of the coupon generation feature.
* **Bug Fix**: Resolved issue where coupon prefix was not properly sanitized.
* **Bug Fix**: Fixed potential for invalid product IDs to be processed.
* **Improvement**: Added caching for product dropdown to improve performance.
* **Improvement**: Added more detailed error messages for failed coupon generation.

= 1.1.0 =
* **Text Domain Standardization**: Fixed WordPress textdomain to match plugin slug for proper internationalization
* **Internationalization Compliance**: Updated all translation functions and POT file to use consistent textdomain
* **Code Quality**: Enhanced code documentation and inline comments for better maintainability
* **WordPress Standards**: Improved compliance with WordPress coding standards and best practices
* **Coupon Generation**: Restored full character set for coupon codes (all lowercase letters and digits)
* **File Structure**: Renamed POT file to match WordPress naming conventions
* **Security Enhancement**: Additional input validation and sanitization improvements
* **Documentation**: Added comprehensive changelog.txt file for WordPress.org compatibility
* **Technical Improvements**: Updated load_plugin_textdomain(), standardized all translation function calls
* **Developer Experience**: Enhanced PHPDoc comments and improved error logging

= 1.0.0 =
* **Initial Release**: Complete WordPress plugin based on original WooCommerce coupon snippet
* **Security Features**: CSRF protection, input sanitization, output escaping, rate limiting
* **Bulk Generation**: Create up to 100 coupons at once with server-friendly processing
* **Product Selection**: Multi-select dropdown for product-specific coupon restrictions
* **Custom Prefixes**: Add custom prefixes to organize coupon codes
* **Admin Interface**: Clean, responsive UI with real-time validation and feedback
* **Performance**: Batch processing and optimized database queries
* **Internationalization**: Full i18n support with .pot translation file
* **Developer Friendly**: Extensive hooks and filters for customization
* **Clean Uninstall**: Complete data removal when plugin is deleted
* **Path Validation**: Improved security by validating logical path structure before filesystem operations
* **Attack Surface Reduction**: Minimized potential attack vectors by pre-validating user input before realpath() calls
* **Security Logging**: Enhanced security event logging for better monitoring of potential attacks


== Upgrade Notice ==

= 1.4.0 =
IMPORTANT: This version includes breaking changes to the text domain and fixes critical security issues. Please update immediately. The text domain has been changed to comply with WordPress standards which may affect custom translations.

= 1.3.0 =
This version includes important security enhancements and bug fixes. It is highly recommended to update for improved security and stability.

= 1.2.0 =
This version includes a comprehensive security audit and hardening. It is highly recommended to update for improved security.

= 1.1.0 =
Important update: Fixed WordPress textdomain for proper internationalization. Enhanced code quality and WordPress standards compliance.

= 1.0.0 =
Initial release - Secure bulk free gift coupon generator for WooCommerce with proper Free Gift Coupons plugin compatibility.
