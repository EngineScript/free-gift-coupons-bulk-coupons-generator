# Tests with a real shop

These tests use the generator in a real browser on a WordPress shop with
WooCommerce and Free Gift Coupons for WooCommerce, and then use the coupons as
a shopper does. They run locally only. Free Gift Coupons for WooCommerce is a
paid plugin that may not be uploaded, so CI tests against stand-ins for it. Run
them before you push a change to the generator, its screen, or its script, and
when a new version of WooCommerce or Free Gift Coupons for WooCommerce is out.

| File | What it does |
| --- | --- |
| `docker-site.sh` | Starts (or removes) the shop in Docker: WordPress with MariaDB, WooCommerce, Free Gift Coupons for WooCommerce, and this plugin as it ships |
| `fixture.php` | Creates the products (simple, with variations, sold out, a draft, without a price, with limited stock, with markup in the name), the pages, and users with different roles |
| `generator.browser.js` | The generator's screen: the form and its messages, runs in batches, the limits, the downloads and the copy button, failures halfway, keyboard use, narrow screens, permissions, refused requests, and what each coupon stores, compared with one made on WooCommerce's own screen. It also checks the screen with axe |
| `shop.browser.js` | The coupons in use, in WooCommerce's classic and block cart and checkout: the gifts are free, a code works once, also when two shoppers have it in their carts, a cancelled order gives it back, expired and trashed codes are refused, variations, stock, and orders made in the admin |
| `state.php` | Prints what the shop stored for a coupon or an order |
| `lib.js` | Helpers of the tests |

All products, users, and addresses are invented.

## Requirements

- A copy of Free Gift Coupons for WooCommerce in
  `.private/woocommerce-free-gift-coupons`, or anywhere else with
  `FGC_PLUGIN_DIR` set. Git ignores `.private`; `docker-site.sh` refuses a copy
  inside the repository that git does not ignore. Never commit the paid plugin.
- Docker, with about 2 GB of free memory.
- Node.js, with the project's packages (`npm ci`) and Playwright's browsers
  (`npx playwright install`).
- Git Bash on Windows, or any POSIX shell.

## Running them

```bash
bash tests/e2e/docker-site.sh start
export E2E_ADMIN_PASSWORD=...   # printed by docker-site.sh
node tests/e2e/generator.browser.js
node tests/e2e/shop.browser.js
```

Each test runs in Chromium, Firefox, and WebKit. Give one of these names
(`chromium`, `firefox`, `webkit`) to run it in that browser only.

`docker-site.sh` accepts `WP_VERSION` (default `7.2`), `WC_VERSION` (default:
the latest), `PHP_TAG` (default `php8.3-apache`), `ORDERS` (`hpos`, the default,
or `posts`: where WooCommerce keeps orders), and `E2E_PORT` (default `8896`).
When you change the port, set `E2E_BASE_URL` for the tests too.

The tests print one line per check. They write the list of results, and a
screenshot of a page where a test stopped, to `E2E_OUT` (default: the temporary
folder).

Remove the shop when done, and then the images:

```bash
bash tests/e2e/docker-site.sh stop
docker image rm wordpress:php8.3-apache mariadb:11.8
```

## What the shop does by itself

- Free Gift Coupons for WooCommerce puts a gift that is sold out in the cart.
  WooCommerce then takes no order until the shopper removes it.
- A gift with variations asks the shopper to choose one in the cart. The
  checkout stays closed until then.
- When a code is used up while a second shopper is at the classic checkout, Free
  Gift Coupons for WooCommerce (3.8.2) clears WooCommerce's message about it. The
  second order goes through without the gift, and the shopper is not told. The
  block checkout stops the order and explains.
