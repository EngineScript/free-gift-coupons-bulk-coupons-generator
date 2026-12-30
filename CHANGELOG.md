# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.11.3] - 2026-12-29

### Changed

- **After a Run**: The message about a run now stands between the button and the codes, and the page scrolls there, so the message, the codes, and the copy and download buttons are on the screen together. Before, the page scrolled up to a message above the form, and the codes were below the screen.
- **Generate Button**: The button now has the size and the colors of the other WordPress buttons, including the color scheme of the user. It had its own blue and was taller.
- **Motion**: Messages appear faster, and the warning about gifts that cannot be given yet appears like the others. The progress bar moves without a new page layout for each step, and stands still for people who ask their system for less motion.

### Fixed

- **Progress of a New Run**: A run now starts with an empty bar and "0 of" its own number of coupons. Before, it showed the numbers of the run before it until the first 10 coupons were made, and the bar ran backwards.
- **Progress After a Run**: The words beside the progress bar now say that a run finished or stopped. Before, they kept saying "Generating coupons".
- **One Coupon**: The message after a run no longer says "1 coupons".
- **Prefix Length**: The text under the prefix field now says that a prefix has up to 8 letters and digits. Before, a longer one was cut without an explanation.
- **Narrow Phones**: On a screen 320 pixels wide, the fields and their texts now stay inside the white card, and the page no longer scrolls sideways.
- **Links to Other Sites**: Links that open a new tab now say so to screen reader users.
- **Right-to-Left Languages**: The colored edges, the spacing, and the progress bar now follow the reading direction.
- **Changes During a Run**: Every coupon of a run is now made from the products, prefix, code length, and expiry date the run started with, and the form is locked until the run ends. Before, each request of 10 coupons read the form again, so a change during the run gave the later coupons other gifts, codes, or expiry dates.
- **Long Product Names**: The names of selected products now wrap inside the product field. Before, a long name ran past its edge and was cut off.
- **Long Messages**: A message is now shown in full. Before, it was cut off at 500 characters, which could leave out products from the list of those that cannot be gifted yet.

## [1.11.2] - 2026-12-27

### Fixed

- **Heading Order**: The "Information" heading beside the form is now a second-level heading, like the other headings on the screen. It was a third-level heading directly under the page title, which made screen reader users expect a section that is not there.

## [1.11.1] - 2026-12-27

### Security

- **Variation Parent Check**: When a product variation is selected, the request is now refused unless the user can also edit its parent product, which the coupon gifts as well. Before, only the variation was checked. WooCommerce does not check who owns a variation's parent product, so a custom role with the `edit_product` capability, but not `edit_others_products`, could create coupons for another owner's variations. The new `FGCBG_Coupon_Generator::get_parent_ids()` method returns the parent product IDs of the selected variations.

### Changed

- **WooCommerce 11.4**: Tested with WooCommerce 11.4 and Free Gift Coupons for WooCommerce 3.8.2.

### Fixed

- **Lowest Product ID**: On WordPress 7.0 and 7.1, a request with the lowest possible integer as a product ID stopped with a PHP error. It is now refused like any other product ID that does not exist.

## [1.11.0] - 2026-12-11

### Added

- **Copy Codes Button**: A **Copy codes** button beside the downloads copies every generated code to the clipboard, one code per line, and confirms it beside the button and to screen readers. The browser's Clipboard API needs a secure (HTTPS) page and may refuse; then the codes are selected in their field and the message says to press Ctrl+C (Command+C on a Mac).

## [1.10.0] - 2026-12-11

### Added

- **Expiry Date**: The generator screen has an optional **Expiry Date** field. A chosen date is saved with each coupon as WooCommerce's own coupon screen saves it, so the coupons expire at 00:00 on that date in the site's time zone. The earliest date is tomorrow and the latest is December 31, 9999. The request handler refuses a date outside that range, or one that is not a real date written as `YYYY-MM-DD`, rather than creating coupons that never expire. `generate_coupons()` and `generate_coupon_batch()` take the date as a new last argument, and create nothing when it cannot be used. The date rules are in a new `FGCBG_Coupon_Expiry` class.
- **Marketing Menu**: WooCommerce lists its coupons under **Marketing** as well as under **WooCommerce**, so the generator now appears at **Marketing > Coupon Generator** too, for users who can open that menu. The item shows the same screen, at its own address (`admin.php?page=free-gift-bulk-coupon-generator-marketing`), so WordPress highlights the Marketing menu there.

### Changed

- **No Expiry by Default**: Generated coupons no longer expire after 365 days. Like coupons created in WooCommerce, they do not expire unless an expiry date is set. The `fgcbg_coupon_expiry_days` filter now defaults to 0 and applies only when no date was chosen; a value below 1 means no expiry, where before it was raised to one day. A site that relies on the old one-year expiry can restore it with the filter. The screen's information box says that coupons do not expire unless a date is set.

## [1.9.0] - 2026-11-26

### Added

- **CSV Download**: The generated codes can now be downloaded as a `.csv` file as well as a `.txt` file. The CSV lists one code per row with no heading row. The `.txt` button's element ID changed from `fgcbg-download-codes` to `fgcbg-download-txt`.

### Changed

- **Minimum PHP 8.3**: Raise the minimum PHP version from 8.2 to 8.3, which WooCommerce requires. PHP 8.2 reaches end of life on December 31, 2026. The tests cover PHP 8.3 to 8.5, and the class constants declare their types, which PHP 8.3 allows.
- **Tested Up To in the Readme Only**: The plugin header no longer declares "Tested up to"; `readme.txt` does. Plugin Check refuses the field in the plugin header, because two copies can drift apart. The scheduled WordPress version check now updates `readme.txt` only.
- **Translation Template**: The template is now generated locally with `composer make-pot` and committed with each change, and the Update Translation File workflow was removed. The script scans every shipped PHP and JavaScript file, now including `uninstall.php` and `assets/js/`, and leaves the template untouched when only its creation date would change. The template was regenerated and adds the "Download .csv" label.
- **Modern PHP**: The code uses PHP 8 forms: short arrays, a `readonly` AJAX handler class with a promoted constructor parameter, an arrow function, a first-class callable, and a `WC_Product` parameter type where only products arrive. Behavior is unchanged.
- **Modern JavaScript**: The admin script uses `replaceAll()` for its global replacements; the result is the same.
- **Tooling**: A new Rector job fails when PHP 8.3 or Rector's dead-code, code-quality, type-declaration, or early-return rules would change the code (`rector.php` skips the rules that conflict with WordPress, each with its reason). ESLint also applies modern-JavaScript rules, and ESLint and Stylelint fail on a browser feature that WordPress's supported browsers lack; the two CSS features that simply have no effect on touch screens are listed as exceptions with that reason. PHPCS requires the short array syntax. `package.json` overrides `smol-toml`, `katex`, and `re2js` (used by the Markdown linter) for their advisories.
- **Psalm 7**: Static analysis runs on Psalm 7. The AJAX handler passes the batch size and code length to its bounding helpers, which check for a string before `absint()`, as the product list and prefix helpers already did, and three `(string)` casts Psalm called redundant are removed. Behavior is unchanged.
- **Workflow Names**: The JavaScript test job is now "JavaScript Tests (Node 24)", the name it has in the other EngineScript plugins.
- **WordPress CSS Standards**: Stylelint checks the stylesheet against WordPress's CSS coding standards (`@wordpress/stylelint-config`) in place of `stylelint-config-standard`. The WordPress config needs Stylelint 17, so Stylelint stays on 17 until the config supports 18. The stylesheet was adjusted to match (a blank line at the start of each media query and keyframes block) and looks the same.

## [1.8.0] - 2026-10-09

### Changed

- **Release Package**: The release ZIP no longer contains `README.md` or `CHANGELOG.md`, or any other Markdown file. `readme.txt` carries the description and the changelog. The package check now applies the file rules of the WordPress.org plugin directory: it refuses a hidden file or directory, a compressed archive, a `.phar`, an executable or script, a name with a space or special character, two names that differ only by case, and a Markdown file.
- **Package Lists**: Added a `.distignore`, and `export-ignore` rules in `.gitattributes`. The release workflow, `.distignore`, and `git archive` now produce the same 13 files, and the package check fails when `.distignore` and the release file list disagree.
- **Stricter Analysis**: PHPStan now runs at level `max` and Psalm at error level 2, and both report nothing. Request and filter values are narrowed to their expected type before use. A filter that returns an object for a coupon limit no longer raises a PHP warning; the value still counts as invalid and the limit falls back to its minimum.
- **Malformed Numbers in a Request**: A batch size or code length that is sent as a list now counts as absent, so the defaults apply (10 coupons, 12 characters). Before, a list counted as 1. The screen never sends a list.
- **Coupon Expiry Limit**: `fgcbg_coupon_expiry_days` still has no maximum in days, as WooCommerce has none. A value that would put the expiry after the year 9999 is now lowered to that year, which is the latest year WooCommerce's coupon screen accepts. Before, a very large value gave a coupon that WooCommerce saved with no expiry date at all, or with a date its coupon screen refuses.
- **Screen Location for Custom Roles**: A user who can publish coupons but cannot open the WooCommerce menu now finds the generator at **Coupons > Coupon Generator**, the top-level menu WooCommerce gives such a user. Before, WordPress refused the screen, because it sat only under the WooCommerce menu. Administrators and Shop Managers still find it at **WooCommerce > Coupon Generator**.
- **Asset URLs**: The admin script and stylesheet URLs are now built from the new `FGCBG_PLUGIN_FILE` constant with `plugin_dir_url()`. `FGCBG_PLUGIN_URL` is still defined and holds the same value.
- **Repository Tooling**: Added a yamllint configuration and corrected the indentation it reported in three YAML files. `.github/copilot-instructions.md` is now a local, untracked file, and `GEMINI.md` was removed. Every entry of `package-lock.json` now carries its integrity hash.

### Fixed

- **Keyboard Focus After a Run**: Keyboard focus returns to the generate button when a run ends. The button is disabled during a run, so the browser dropped focus and keyboard and screen-reader users had to start again from the top of the page. Focus is left alone when the user has moved it elsewhere.
- **Request With the Lowest Integer**: A hand-made request whose batch size or code length was `-9223372036854775808` ended in a PHP error and an HTTP 500 response. The value is now bounded like any other value that is too large. No coupon was created by such a request.
- **Uninstall File Packaging**: The release ZIP now includes `uninstall.php`, so WordPress runs the plugin's own uninstall routine when the plugin is deleted. It still removes nothing; generated coupons are kept.

## [1.7.0] - 2026-10-03

### Security

- **AJAX Request Routing**: Coupon-generation requests now use the WordPress-provided admin AJAX URL from `admin_url()` instead of a hardcoded relative endpoint.
- **Coupon Capability Enforcement**: Changed coupon generator access checks from the broad WooCommerce management capability to WooCommerce's coupon publishing capability before allowing free-gift coupon creation.
- **Coupon Code Generation**: The random part of each code is now drawn uniformly with `wp_rand()` from lower-case letters and digits, without the look-alike characters `i`, `l`, `o`, `0`, and `1`. It no longer comes from `wp_generate_password()`, so `random_password` filters from other plugins cannot shorten or fix coupon codes.
- **Default Code Length**: The default random code length is now 12 characters instead of 8. The allowed range of 8 to 24 is unchanged.
- **Gift Product Checks**: A request is refused when a selected product is in the trash or is not a product, or when more than 20 products are selected. Draft and other unpurchasable products are still accepted, as Free Gift Coupons for WooCommerce accepts them, and the screen now shows a warning naming them, because they cannot be gifted until they are published, in stock, and have a price.
- **Menu Title Escaping**: The translated submenu title is now escaped, because WordPress prints submenu titles as HTML.

### Changed

- **Modern JavaScript Admin UI**: Refactored the admin script to use native DOM APIs, `fetch()`, `URLSearchParams`, async batch generation, and class-based controller organization for a modern browser baseline.
- **Asset Loading**: Removed the plugin's direct jQuery dependency and deferred the standalone admin script for better loading performance. The script depends on WooCommerce's enhanced select and on `wp-a11y`.
- **JavaScript Configuration**: Renamed the runtime config object to `fgcbgAdminConfig`. It is passed with `wp_localize_script()`, and the script works on a frozen copy (`Object.freeze()`).
- **Validation Flow**: Simplified client-side validation so the first invalid field is tracked through a single validation list instead of repeated conditional chains.
- **WordPress API Usage**: Prefer WordPress datetime APIs for generated coupon expiry calculations.
- **Development Tooling**: Added VIPWPCS to the Composer development dependencies for local standards testing.
- **Minimum WordPress Version**: Raised the minimum supported WordPress version from 6.8 to 7.0.
- **Tested Up To**: WordPress 7.1.
- **Free Gift Coupons Metadata**: Generated coupons now also store `_wc_free_gift_coupon_free_shipping` (`no`) and `_wc_fgc_product_sync_ids` (empty), as Free Gift Coupons for WooCommerce does for every coupon it saves.
- **Plugin Requirements**: Declared WooCommerce as a required plugin with the `Requires Plugins` header, so WordPress refuses activation without it. Added `WC requires at least: 10.8` and `WC tested up to: 11.1`, and declared compatibility with WooCommerce High-Performance Order Storage.
- **Dependency Notices**: The WooCommerce and Free Gift Coupons notices are now shown only to users who can activate plugins, or to anyone on the generator screen, instead of to every user on every admin screen.
- **Coupon Descriptions**: Generated coupon descriptions no longer end with "(Batch n/m)". The numbers counted within a single request of ten, not within the whole run.
- **Hook Arguments**: `fgcbg_before_coupon_generation` and `fgcbg_after_coupon_generation` now receive the validated list of product IDs, the same list `fgcbg_coupon_generated` receives, instead of the caller's raw argument.
- **Failed Requests**: A request that creates no coupons now returns an error with an explanation instead of a success response with zero coupons.
- **Request Handling**: Request values are read in one place, directly after the nonce and capability checks.
- **Generation Delay**: Removed the 0.1 second pause after every fiftieth coupon. It dated from single-request generation and could not occur in batches of ten.
- **Number Fields**: The coupon count and code length fields no longer rewrite themselves on every keystroke. They are brought into range when the field is left, and the server and submit-time checks still enforce the limits.
- **Notices**: Error notices now stay until the next attempt instead of disappearing after five seconds, only one notice is shown at a time, and errors and completion are announced to screen readers.
- **Screen Detection**: The admin script and styles are loaded by comparing with the hook suffix WordPress returns for the generator screen instead of a hardcoded name.
- **Missing Script or Settings**: The page now says so when JavaScript is disabled or the script settings could not be loaded, and disables the form in the second case.
- **Unreadable Responses**: When a response cannot be read, the message now says that coupons may have been created and to check WooCommerce > Coupons before generating again.
- **Expired Sessions**: When WordPress refuses a request because the session has ended or the page's security token has expired, the screen now asks you to reload the page instead of telling you to try again.
- **Prefix Field**: The coupon prefix field now shows the prefix in lower case, the way coupon codes are stored, instead of upper-casing it.
- **Interface Text**: The large-run confirmation, the "many coupons" caution, and the note under the coupon count no longer warn about PHP timeouts, which applied to single-request generation. The note now says that coupons are generated in small batches and to keep the page open.
- **Expiry Text**: The sidebar now says that coupons expire after 1 year "by default", because the period can be changed with the `fgcbg_coupon_expiry_days` filter.
- **Prefix Placeholder**: The prefix field's placeholder text is now translatable.
- **Hook Documentation**: The three actions and three filters are documented where they fire and in `README.md`, including their arguments.
- **Documentation**: Corrected `README.md` and `readme.txt`: menu location (WooCommerce > Coupon Generator), WooCommerce 10.8 requirement, required capabilities, default code length, installing from the release zip file, and the per-run limit, which the server does not enforce across requests.
- **Translation Template**: Regenerated `languages/free-gift-bulk-coupon-generator.pot`.

### Fixed

- **Static Analysis Finding**: Removed a useless conditional in admin form validation where the first invalid field check always evaluated the same way.
- **Psalm Include Resolution**: Load bootstrap class files with analyzer-resolvable paths. The `FGCBG_PLUGIN_PATH` constant is still defined.
- **Early Dependency Check**: The Free Gift Coupons check no longer runs on `plugins_loaded`. On translated sites it loaded WooCommerce translations too early, and it could report the dependency as missing before that plugin had registered its coupon type.
- **Unreported Coupons**: An error thrown by a `fgcbg_coupon_generated` callback no longer causes a saved coupon to be reported as failed and replaced by another.
- **Unsaved Coupons**: A coupon that WooCommerce did not save is no longer reported as generated.
- **Error Logging**: Coupon generation errors are now written to the WooCommerce log on every site, not only when `WP_DEBUG` is enabled.
- **Prefix Type Check**: The coupon prefix is confirmed to be a string before it is sanitized.
- **Product Search Styles**: The WooCommerce admin stylesheet, which carries the product search styles, is now loaded on the generator screen, before the plugin's own stylesheet.
- **Code Length Field**: Typing a two-digit length such as 12 no longer ends up as 24.
- **Invalid Field Highlight**: The highlight on an invalid field is no longer removed the moment the field receives focus. Invalid fields are also marked with `aria-invalid`, and the product search shows the highlight on its visible control.
- **Success Notices**: Success notices no longer accumulate across runs.
- **Accessible Names**: The generated-codes text area and the progress bar now have accessible names, and the decorative warning icon is hidden from screen readers.
- **Out-of-Range Filter Values**: A `fgcbg_max_coupons_per_batch`, `fgcbg_coupon_expiry_days`, or `fgcbg_coupon_code_length` filter that returns a number too large for an integer no longer causes a PHP 8.5 warning, which could break the response; the value is clamped instead.
- **Caution Text Contrast**: The "many coupons" caution text now meets the WCAG AA contrast ratio.
- **Notice Animation Scope**: The entrance animation no longer applies to success notices from WordPress or other plugins.

## [1.6.0] - 2026-05-17

### Added

- **AJAX Batch Coupon Generation**: Replaced synchronous form POST with AJAX-based batch processing. Coupons are generated in batches of 10 with a real-time progress bar, eliminating timeout risks for large batches.
- **WooCommerce Select2 Product Search**: Replaced static `<select multiple>` dropdown (limited to pre-loaded products) with WooCommerce's built-in AJAX product search (`wc-product-search`). Scales to unlimited catalog sizes with search-as-you-type.
- **Progress Bar UI**: Added visual progress bar with coupon count during AJAX batch generation.
- **CSS Custom Properties**: Defined all colors as `:root` CSS custom properties for consistency and maintainability.
- **Accessibility**: Added `aria-describedby` attributes to all form fields linking to their description text.
- **i18n-safe List Formatting**: Product name lists in coupon descriptions now use `wp_sprintf( '%l', ... )` for proper localized formatting (Oxford comma, translated conjunctions).
- **JavaScript Internationalization**: All user-facing JS strings are now sourced from `wp_add_inline_script()` data - no hardcoded English.
- **Named Constants**: Extracted magic numbers to class constants for batch size, generation delays, prefix length, code length, and default expiry.

### Changed

- **Plugin Rename**: Renamed plugin from "WC Free Gift Coupons Bulk Coupon Generator" to "Free Gift Coupons Bulk Coupon Generator" to remove WC prefix while maintaining clarity as a companion to the Free Gift Coupons for WooCommerce plugin.
  - Renamed main class from `WooCommerceFreeGiftBulkCoupons` to `FGCBG_Plugin`
  - Updated all plugin constants: `SCG_*` -> `FGCBG_*` (Free Gift Coupons Bulk Generator)
  - Updated all function names and hooks to use `fgcbg_` prefix instead of `scg_`
  - Updated all coupon metadata keys from `_scg_*` to `_fgcbg_*`
  - Updated helper functions and initialization callbacks
  - Updated PHPCS and composer configuration

  **Migration Notes**: External code depending on the old hooks, filters, constants, or function names will need updating. This is considered a major version change due to the breaking API changes.

- **File Architecture**: Split monolithic single-file plugin into modular architecture:
  - `includes/class-fgcbg-plugin.php` - Main plugin class (singleton, hooks, AJAX handler)
  - `includes/class-fgcbg-coupon-generator.php` - Coupon generation logic
  - `includes/class-fgcbg-admin-page.php` - Admin page rendering
  - `free-gift-bulk-coupon-generator.php` - Slim entry point (~60 lines)

- **ESNext JavaScript**: Modernized admin.js to use `const`/`let`, arrow functions, template literals, optional chaining (`?.`), and nullish coalescing (`??`). WordPress 6.8+ targets modern browsers.
- **Admin Notices**: Replaced anonymous `add_action('admin_notices', ...)` closures with a named notice-queue pattern (unhookable by other plugins). AJAX handler now returns JSON responses directly.
- **CSS Standards**: Rewrote `admin.css` with tab indentation, alphabetical property ordering, proper section comment headers, and `@package`/`@since` in file header per WordPress Coding Standards.
- **PHPDoc**: Added `@since` tags to all class properties and constants. Complete `@param`, `@return`, `@since` on all methods.

### Fixed

- **Text Domain Slug**: Updated the plugin header, translation calls, PHPCS configuration, and POT file to use `free-gift-bulk-coupon-generator`, matching the main plugin file slug expected by WordPress Plugin Check.
- **CSRF in `admin_init()`**: Restored nonce verification before processing form data to prevent CSRF. The v1.5.1 removal was incorrect - without it, `$_POST` is accessed before any security check. (Now replaced entirely by AJAX `check_ajax_referer()`.)
- **XSS in Success Notice**: Wrapped `sprintf()` output in `esc_html()` (using `__()` instead of `esc_html__()` for the format string) to properly escape the final rendered output.
- **Coupon Generation Parse Error**: Restored a missing `catch` block and success return path in `create_single_coupon()` to fix `Cannot use try without catch or finally`.
- **Error Logging**: `log_coupon_error()` now logs `$exception->getMessage()` instead of the useless `$exception->getCode()`.
- **Inline Styles**: Removed all inline `style` attributes from PHP and JavaScript; moved to dedicated CSS classes.
- **wordpress-stubs Version**: Updated `composer.json` from `^6.8` to `^6.9` to match "Tested up to" version.

### Removed

- **Static Product Dropdown Cache**: Removed `get_products_for_dropdown()`, `invalidate_product_cache()`, and product cache invalidation hooks. Replaced by WooCommerce AJAX search.
- **Synchronous Form POST**: Removed `admin_init()` and `handle_coupon_generation()` methods. All coupon generation is now via AJAX.
- **Product Cache Transient Cleanup**: Removed `fgcbg_products_dropdown` transient cleanup from `uninstall.php` (transient no longer exists).

## [1.5.1] - 2026-02-23

### Fixed

- **Double-Escaping in Product Dropdown**: Removed premature `esc_html()` calls in `get_products_for_dropdown()` that caused double-escaping when rendered. Escaping now occurs only at render time in `render_product_selection_field()`.
- **Double-Escaping in Success Notice**: Removed redundant `esc_html()` wrapping an integer inside an already-escaped `esc_html__()` format string in the coupon generation success message.
- **Redundant Nonce Verification**: Removed duplicate nonce check in `admin_init()` - the nonce is properly verified once inside `handle_coupon_generation()`.
- **Rate Limiting Transient Leak**: All early-return validation paths in `handle_coupon_generation()` now clear the rate-limiting transient, preventing users from being locked out for 5 minutes after a validation error.
- **FAQ Inaccuracy**: Corrected readme.txt FAQ to reference `random_int()` instead of the incorrect `wp_generate_password()`.
- **Version Mismatch**: Synchronized version numbers across README.md, GEMINI.md, readme.txt, and plugin header.

### Improved

- **Naming Collision Protection**: Added `defined()` guards around `SCG_PLUGIN_URL`, `SCG_PLUGIN_PATH`, and `SCG_PLUGIN_VERSION` constants to prevent fatal errors. Renamed uninstall helper `scg_delete_transients_with_prefix()` to `wc_fgbcg_delete_transients_with_prefix()` for namespace safety.
- **Implemented `scg_coupon_code_length` Filter**: The documented filter now actually works, with sane bounds enforcement (8-32 characters).
- **Removed Dead Code**: Removed unused JavaScript AJAX data that had no corresponding AJAX handler.
- **Removed Misplaced Security Headers**: Removed HTTP header injection from `admin_enqueue_scripts` hook where headers are typically already sent. WordPress already provides these protections via its admin framework.
- **Cleaned Up Redundant Comments**: Simplified inline comment noise on sanitization lines.

## [1.5.0] - 2025-08-23

### Fixed

- **Plugin Initialization**: Fixed plugin load order by moving initialization to `plugins_loaded` hook instead of immediate global scope execution. This prevents potential conflicts with WooCommerce and ensures all dependencies are properly loaded before initialization.
- **PHPStan Compatibility**: Fixed PHPStan errors including type casting for `esc_html()` and added proper annotations for WooCommerce class types.
- **Code Style and Documentation**: Addressed multiple code style issues, including whitespace, alignment, and indentation, to improve readability and maintainability.
- **PHPDoc Blocks**: Added comprehensive PHPDoc blocks to all functions, ensuring all parameters and return values are clearly documented.
- **Trailing Whitespace**: Removed trailing whitespace from PHP files to comply with coding standards.
- **Code Quality Comments**: Added comprehensive comments addressing Codacy false positives specific to WordPress development environment.

### Improved

- Fixed WordPress coding standards violations in function formatting
- Fixed anonymous function spacing and indentation issues
- Added missing parameter documentation for validate_products function
- Added return type documentation for generate_coupons function
- Improved code alignment and formatting consistency
- Addressed Codacy static analysis issues with appropriate comments for WordPress-specific patterns

## [1.4.0] - 2025-01-15

### Breaking Changes

- **Text Domain Standardization**: Changed text domain from `free-gift-coupons-bulk-coupons-generator` to `free-gift-coupons-bulk-coupons-generator` to comply with WordPress standards that require only lowercase letters, numbers, and hyphens.

### Security

- **Nonce Verification Fix**: Added proper nonce verification in the `admin_init` method to prevent unauthorized form processing and address WordPress.Security.NonceVerification.Missing warning.

### Improvements

- **Deprecated Function Removal**: Removed the deprecated `load_plugin_textdomain()` call as WordPress automatically handles plugin translations for plugins hosted on WordPress.org since version 4.6.
- **Repository Links Update**: Updated all GitHub repository links to use lowercase format to match the renamed repository.
- **Testing Support**: Added `wc_free_gift_bulk_coupons_is_loaded()` helper function to improve compatibility with testing frameworks and replace the removed test function.

### Development

- **Package References**: Updated all `@package` references to use the new lowercase text domain format.

## 1.3.0 - August 2, 2025

### Security

- **Secure Coupon Generation**: Replaced `wp_rand()` with the more secure `random_int()` for generating coupon codes, ensuring cryptographic-level randomness and reducing the risk of predictable codes.
- **Streamlined Nonce Verification**: Removed a redundant nonce check in `admin_init` to simplify the security workflow, as the primary verification is already handled in `handle_coupon_generation`.

### Bug Fixes

- **Corrected Transient Removal**: Fixed a bug in `uninstall.php` where an incorrect transient key was used, preventing cached product data from being properly deleted upon plugin uninstallation.

### Refactoring

- **Code Cleanup**: Removed the unused `fgbcg_admin_menu()` function to improve code clarity and maintainability.

## 1.2.0 - July 15, 2025

### Security

- **Comprehensive Security Audit**: Conducted a full security review and implemented hardening measures across the plugin to protect against common vulnerabilities.
- **HTTP Security Headers**: Added `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` headers to enhance protection against content sniffing and clickjacking attacks.
- **Enhanced Input Sanitization**: Improved sanitization and validation of all user inputs to provide stronger defense against XSS and other injection-based threats.
- **Rate Limiting**: Implemented a rate-limiting mechanism to prevent brute-force attacks and abuse of the coupon generation feature.

### Bug Fixes

- **Prefix Sanitization**: Resolved an issue where the coupon prefix was not being properly sanitized, closing a potential security gap.
- **Invalid Product ID Handling**: Fixed a bug that could allow invalid product IDs to be processed, improving data integrity.

### Improvements

- **Performance Boost**: Added transient caching for the product dropdown, significantly improving performance on sites with many products.
- **Error Messaging**: Implemented more descriptive error messages for failed coupon generation, making it easier to diagnose issues.

## 1.1.0 - June 25, 2025

### Improvements & Fixes

- **Text Domain Standardization**: Fixed WordPress textdomain to match plugin slug `free-gift-coupons-bulk-coupons-generator`
- **Internationalization Compliance**: Updated all translation functions and POT file to use consistent textdomain
- **Code Quality**: Enhanced code documentation and inline comments for better maintainability
- **WordPress Standards**: Improved compliance with WordPress coding standards and best practices
- **Coupon Generation**: Restored full character set for coupon codes (all lowercase letters and digits)
- **File Structure**: Renamed POT file to match WordPress naming conventions
- **Security Enhancement**: Additional input validation and sanitization improvements
- **Documentation**: Added comprehensive changelog.txt file for WordPress.org compatibility

### Technical Changes

- Updated load_plugin_textdomain() to use correct textdomain
- Standardized all `__()`, `esc_html__()`, `esc_attr_e()` function calls
- Enhanced PHPDoc comments and function documentation
- Improved error logging and debug information
- Added comprehensive version tracking across all project files

## 1.0.0 - June 17, 2025

### Initial Release

- **Core Features**: WordPress plugin for generating bulk free gift coupons that work with Free Gift Coupons for WooCommerce
- **Admin Interface**: User-friendly admin panel in WooCommerce menu
- **Multi-Product Support**: Select single or multiple products for free gift coupon generation
- **Custom Prefixes**: Add custom prefixes to coupon codes (e.g., GIFTABC123)
- **Bulk Generation**: Generate up to 100 coupons at once with timeout protection
- **Free Gift Compatibility**: Creates coupons with proper gift_info data structure for Free Gift Coupons for WooCommerce plugin
- **Security First**: Enterprise-grade security with nonces, capability checks, input sanitization
- **Rate Limiting**: Prevent concurrent generation requests
- **Performance Optimized**: Caching, optimized queries, memory-efficient processing
- **Internationalization**: Ready for translation into multiple languages
- **WordPress Standards**: Follows all WordPress coding standards and best practices
- **OWASP Compliant**: Meets OWASP security guidelines for web applications
- **Error Handling**: Graceful error handling with user-friendly messages
- **Responsive Design**: Works perfectly on desktop and mobile devices

### Security Features

- **XSS Prevention**: All outputs properly escaped using WordPress functions
- **CSRF Protection**: WordPress nonce verification for all form submissions
- **Input Validation**: Comprehensive sanitization and validation of all inputs
- **SQL Injection Protection**: Uses WordPress/WooCommerce APIs exclusively
- **Rate Limiting**: User-based request limiting with transients
- **HTTP Security Headers**: X-Content-Type-Options, X-Frame-Options
- **File System Protection**: .htaccess protection for sensitive files
