# Threat model: Free Gift Coupons Bulk Coupon Generator
<!-- threat-model-format: 1 -->

## System

A WordPress plugin, distributed through GitHub releases, that adds one wp-admin screen and one
admin AJAX action (`fgcbg_generate_batch`) for minting bulk WooCommerce coupons of the `free_gift` type that the
Free Gift Coupons for WooCommerce plugin redeems. Each site owner installs and operates it; it has no front-end
route, REST route, cron job, or stored setting. The shipped package is the main file, `includes/`, `assets/`,
`languages/`, `uninstall.php`, and `readme.txt`. Tests, `stubs/`, the lint and analysis configuration, and
`.github/` (CI and release automation) do not ship, but `.github/` runs with repository credentials.

## Principals

- P1 Anonymous visitor or shopper: anyone on the site. Controls: requests to `admin-ajax.php` without a session,
  coupon codes typed at checkout. Trusted for: nothing.
- P2 Logged-in user without coupon capabilities (customer, subscriber, contributor, author): Controls: authenticated
  requests to `admin-ajax.php`, including every `$_POST` field of `fgcbg_generate_batch`. Trusted for: nothing in
  this plugin.
- P3 Coupon manager: a user with `publish_shop_coupons` (WooCommerce Shop Manager, or a custom role) who may not hold
  `edit_product` for every product or `manage_woocommerce`. Controls: every field of the generator form and of the
  AJAX request. Trusted for: creating coupons whose gift products they can edit.
- P4 Product editor: a user who can edit product names (shown in coupon descriptions and in the AJAX warning).
  Controls: product titles. Trusted for: editing products, not for running script in another user's admin session
  (assumed: on multisite or with `unfiltered_html` removed).
- P5 Administrator and site owner: Controls: plugin filters (`fgcbg_max_coupons_per_batch`,
  `fgcbg_coupon_code_length`, `fgcbg_coupon_expiry_days`), the `fgcbg_coupon_generated` action, and other installed
  plugins. Trusted for: everything.
- P6 GitHub contributor without write access: Controls: the title, body, and branch of an issue or pull request,
  and the code of a fork's pull request. Trusted for: nothing in the CI.

## Assets

- A1 Free gift coupons: each valid code gives its holder products at no charge; an unauthorized or guessable code is
  a direct loss of stock and revenue.
- A2 The coupon codes shown to P3 in the browser and in the downloaded `.txt` and `.csv` files.
- A3 The admin session of P3 and P5 (the AJAX nonce and the cookies that authorize coupon creation).
- A4 The repository, its releases, and the `GITHUB_TOKEN` of the workflows.

## Wanted

- W1 A principal below P3 creates coupons, or P3 creates a coupon for a gift product they cannot edit. Where: S1.
  Why: unauthorized free products (assumed).
- W2 Coupon codes that can be guessed or enumerated, codes that collide with an existing coupon, or a coupon that is
  saved with weaker limits than the screen states (usage limit 1, individual use, the requested expiry).
  Where: S1. Why: redemption by P1 (assumed).
- W3 Script execution in an admin session from a product name, a server message, or a code, in the page or the
  downloaded files (CSV formula injection included). Where: S1, S2. Why: A3 (assumed).
- W4 A request that makes the server do unbounded work or create more coupons than the stated limits. Where: S1.
  Why: availability of the shop (assumed).
- W5 A workflow step that runs code or shell text from P6, or that gives P6 a write token. Where: S3. Why: A4
  (assumed).

## Not wanted

(none stated by the owners yet)

## Validation

- V1 A finding names the principal (P1 to P6), the request or input that principal sends, and the path through the
  code to the coupon, output, or workflow step that it affects.
- V2 A finding that depends on another plugin, a filter, or a role that a site owner configures names that
  configuration, and is not reported when only P5 can set it.
- V3 Local checks: `composer check-all` (static analysis and the PHPUnit unit suite) and `npm test` (the
  JavaScript tests in `tests/js/`). The compatibility workflow generates the integration tests and runs them.

## Surfaces

### S1 Coupon generation AJAX action

- paths: `includes/class-fgcbg-ajax-handler.php`, `includes/class-fgcbg-coupon-generator.php`,
  `includes/class-fgcbg-coupon-expiry.php`, `includes/class-fgcbg-dependencies.php`
- reached by: P2, P3 (P1 only reaches `wp_ajax_nopriv_`, which the plugin does not register)
- input: `nonce`, `product_ids[]`, `batch_size`, `coupon_prefix`, `coupon_code_length`, `coupon_expiry_date`
- invariants:
  - I1 The nonce `fgcbg_ajax_nonce` is checked before any request value is read. Enforced:
    `includes/class-fgcbg-ajax-handler.php` `FGCBG_Ajax_Handler::generate_batch` (`check_ajax_referer`).
  - I2 The user holds `publish_shop_coupons`, and `edit_product` for every selected product, before a coupon is
    created. Enforced: `includes/class-fgcbg-ajax-handler.php` `generate_batch`, `current_user_can_edit_products`.
  - I3 Request values are bounded before use: at most `MAX_GIFT_PRODUCTS` products, a batch of at most
    `MAX_COUPONS_PER_BATCH`, a code length from `MIN_CODE_LENGTH` to `MAX_CODE_LENGTH`, an alphanumeric prefix of at
    most `MAX_PREFIX_LENGTH`, and an expiry date that is a real date after today. Enforced:
    `includes/class-fgcbg-ajax-handler.php` `to_absint_list`, `to_batch_size`, `to_code_length`;
    `includes/class-fgcbg-coupon-generator.php` `normalize_prefix`, `prepare_generation_params`;
    `includes/class-fgcbg-coupon-expiry.php` `FGCBG_Coupon_Expiry::is_usable_date`.
  - I4 Every random code character comes from `wp_rand()` over `CODE_ALPHABET`, and a code that already exists is
    not saved. Enforced: `includes/class-fgcbg-coupon-generator.php` `generate_coupon_code`, `coupon_code_exists`.
  - I5 Every saved coupon has the `free_gift` type, individual use, and a usage limit of 1. Enforced:
    `includes/class-fgcbg-coupon-generator.php` `set_coupon_properties`.
  - I6 Trashed and missing products are refused. Enforced: `includes/class-fgcbg-coupon-generator.php`
    `validate_products`.
- sinks: `WC_Coupon::save()`, coupon meta `_wc_free_gift_coupon_data`, the JSON response (codes, warning text).

### S2 Admin screen and its script

- paths: `includes/class-fgcbg-plugin.php`, `includes/class-fgcbg-admin-page.php`,
  `includes/class-fgcbg-admin-assets.php`, `assets/js/admin.js`, `free-gift-bulk-coupon-generator.php`
- reached by: P3, P5; P4 through product names in the AJAX response
- input: the AJAX response (codes, messages, the warning with product names), the product search results of
  WooCommerce's enhanced select
- invariants:
  - I7 The screen is registered with the capability `publish_shop_coupons`. Enforced:
    `includes/class-fgcbg-plugin.php` `FGCBG_Plugin::add_admin_menu`, `add_marketing_menu_item`.
  - I8 The script and its nonce are enqueued only on the generator screen. Enforced:
    `includes/class-fgcbg-admin-assets.php` `FGCBG_Admin_Assets::enqueue`.
  - I9 Server text is written to the page as text, not HTML. Enforced: `assets/js/admin.js` `buildNotice`,
    `buildWarningSpan` (`textContent`).
  - I10 PHP output is escaped. Enforced: `includes/class-fgcbg-admin-page.php` (`esc_html_e`, `esc_attr`).
- sinks: the DOM of the admin screen, the clipboard, the `.txt` and `.csv` downloads.

### S3 CI and release workflows

- paths: `.github/workflows/*.yml`, `.github/scripts/*.py`, `.github/scripts/*.php`
- reached by: P6 (issues, pull requests, forks), P5 (pushes to `main`, manual dispatch)
- input: issue and pull request events, the code of a pull request in `pull_request` runs
- invariants:
  - I11 No workflow uses `pull_request_target`, so a run for a fork's pull request gets a read-only token and no
    secrets. Enforced: `.github/workflows/*.yml`.
  - I12 Workflows that run on events from P6 hold only the permissions their job names. Enforced: the
    `permissions:` blocks of `.github/workflows/*.yml`.
- sinks: `GITHUB_TOKEN` with `contents: write` (release, branch cleanup, tested-up-to update), issue and pull
  request comments, the release archive.

## Global invariants

- G1 The plugin registers no `wp_ajax_nopriv_` action, REST route, or front-end hook. Enforced:
  `includes/class-fgcbg-plugin.php` `FGCBG_Plugin::init`, `includes/class-fgcbg-ajax-handler.php` `register_hooks`.
- G2 Every request value is read in `FGCBG_Ajax_Handler::generate_batch` and nowhere else. Enforced:
  `includes/class-fgcbg-ajax-handler.php`.
