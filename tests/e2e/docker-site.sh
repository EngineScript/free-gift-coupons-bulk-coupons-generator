#!/usr/bin/env bash
# Start (or remove) a disposable WordPress shop with MariaDB in Docker for the end-to-end tests:
# WooCommerce, Free Gift Coupons for WooCommerce, this plugin as it ships, and the test fixture.
#
#   bash tests/e2e/docker-site.sh start   # build the shop and print the password
#   bash tests/e2e/docker-site.sh stop    # remove the containers, their volumes, and the network
#
# Free Gift Coupons for WooCommerce is a paid plugin. It is read from FGC_PLUGIN_DIR (default
# .private/woocommerce-free-gift-coupons, which git ignores) and copied into the local container only.
#
# Environment: WP_VERSION (default 7.2), WC_VERSION (default latest), PHP_TAG (default php8.3-apache),
# E2E_PORT (default 8896), ORDERS (hpos, the default, or posts: where WooCommerce keeps orders).
set -euo pipefail

ACTION="${1:-start}"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
FGC="${FGC_PLUGIN_DIR:-$REPO/.private/woocommerce-free-gift-coupons}"
WP_VERSION="${WP_VERSION:-7.2}"
PHP_TAG="${PHP_TAG:-php8.3-apache}"
PORT="${E2E_PORT:-8896}"
ORDERS="${ORDERS:-hpos}"
NET=fgcbg-e2e
DB=fgcbg-e2e-db
WP=fgcbg-e2e-wp
export MSYS_NO_PATHCONV=1

stop() {
	docker rm -f -v "$WP" "$DB" >/dev/null 2>&1 || true
	docker network rm "$NET" >/dev/null 2>&1 || true
}

# docker cp needs a Windows path on Git Bash, where path conversion is switched off above.
native() {
	cygpath -w "$1" 2>/dev/null || printf '%s' "$1"
}

if [ "$ACTION" = "stop" ]; then
	stop
	exit 0
fi

if [ ! -f "$FGC/woocommerce-free-gift-coupons.php" ]; then
	echo "Free Gift Coupons for WooCommerce is not in $FGC. Set FGC_PLUGIN_DIR to your licensed copy." >&2
	exit 1
fi
# The paid plugin must never reach a commit.
case "$FGC/" in
"$REPO"/*)
	if ! (cd "$REPO" && git check-ignore -q "${FGC#"$REPO"/}"); then
		echo "$FGC is inside the repository and git does not ignore it. Move it before you go on." >&2
		exit 1
	fi
	;;
esac

cli() {
	docker exec -u www-data -w /var/www/html -e WP_CLI_CACHE_DIR=/tmp/wp-cli-cache "$WP" wp "$@"
}

stop
docker network create "$NET" >/dev/null
docker run -d --name "$DB" --network "$NET" --memory 768m --cpus 1 \
	-e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=wp -e MARIADB_USER=wp -e MARIADB_PASSWORD=wp mariadb:11.8 >/dev/null
# Apache listens on the published port inside the container too, so the site reaches itself.
docker run -d --name "$WP" --network "$NET" --memory 1500m --cpus 3 -p "127.0.0.1:$PORT:$PORT" \
	-e WORDPRESS_DB_HOST="$DB" -e WORDPRESS_DB_USER=wp -e WORDPRESS_DB_PASSWORD=wp -e WORDPRESS_DB_NAME=wp \
	-e WORDPRESS_DEBUG=1 -e WORDPRESS_CONFIG_EXTRA="define( 'WP_DEBUG_LOG', '/tmp/e2e-debug.log' ); define( 'WP_DEBUG_DISPLAY', false ); define( 'WP_MEMORY_LIMIT', '512M' );" \
	--entrypoint sh "wordpress:$PHP_TAG" -c \
	"echo memory_limit=512M > /usr/local/etc/php/conf.d/e2e.ini && sed -i 's/^Listen 80\$/Listen $PORT/' /etc/apache2/ports.conf && sed -i 's/<VirtualHost \\*:80>/<VirtualHost *:$PORT>/' /etc/apache2/sites-available/000-default.conf && exec docker-entrypoint.sh apache2-foreground" >/dev/null

ready=''
for _ in $(seq 1 90); do
	# The site's own PHP connects over the network, as WordPress will: the database image answers on its
	# socket earlier, while it is still being set up.
	if docker exec "$WP" test -f /var/www/html/wp-config.php &&
		docker exec "$WP" php -r 'mysqli_report( MYSQLI_REPORT_OFF ); exit( @mysqli_connect( getenv( "WORDPRESS_DB_HOST" ), "wp", "wp", "wp" ) ? 0 : 1 );'; then
		ready=1
		break
	fi
	sleep 2
done
if [ -z "$ready" ]; then
	echo 'The site did not start.' >&2
	docker logs --tail 20 "$DB" >&2
	exit 1
fi

docker exec "$WP" sh -c 'curl -sSfL -o /usr/local/bin/wp https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar && chmod 755 /usr/local/bin/wp && chown -R www-data:www-data /var/www/html'
cli core download --version="$WP_VERSION" --force --skip-content >/dev/null
PASS="$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')"
cli core install --url="http://127.0.0.1:$PORT" --title='E2E shop' --admin_user=admin --admin_password="$PASS" --admin_email=admin@example.invalid --skip-email >/dev/null
if [ -n "${WC_VERSION:-}" ]; then
	cli plugin install woocommerce --version="$WC_VERSION" --activate >/dev/null
else
	cli plugin install woocommerce --activate >/dev/null
fi

docker cp "$(native "$FGC")" "$WP:/var/www/html/wp-content/plugins/woocommerce-free-gift-coupons" >/dev/null
docker exec "$WP" mkdir -p /var/www/html/wp-content/plugins/free-gift-bulk-coupon-generator /e2e
# The plugin under test, as it would ship.
for item in free-gift-bulk-coupon-generator.php uninstall.php includes assets languages readme.txt LICENSE; do
	docker cp "$(native "$REPO/$item")" "$WP:/var/www/html/wp-content/plugins/free-gift-bulk-coupon-generator/" >/dev/null
done
for script in fixture.php state.php; do
	docker cp "$(native "$REPO/tests/e2e/$script")" "$WP:/e2e/" >/dev/null
done
docker exec "$WP" chown -R www-data:www-data /var/www/html/wp-content
# WooCommerce's redirect to its welcome screen would end the next command before it does anything.
cli transient delete _wc_activation_redirect >/dev/null
cli plugin activate woocommerce-free-gift-coupons free-gift-bulk-coupon-generator >/dev/null
cli plugin is-active woocommerce-free-gift-coupons
cli plugin is-active free-gift-bulk-coupon-generator
# WooCommerce lets the storage change only while there are no orders.
if [ "$ORDERS" = posts ]; then
	cli option update woocommerce_custom_orders_table_enabled no >/dev/null
fi
cli eval-file /e2e/fixture.php "$PASS"

echo "Site: http://127.0.0.1:$PORT  WordPress $(cli core version)  WooCommerce $(cli plugin get woocommerce --field=version)  Free Gift Coupons $(cli plugin get woocommerce-free-gift-coupons --field=version)  $(docker exec "$WP" php -r 'echo "PHP ", PHP_VERSION;')  orders: $ORDERS"
echo "E2E_ADMIN_PASSWORD=$PASS"
