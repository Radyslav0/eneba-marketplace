#!/bin/sh
set -e

# Render injects $PORT; bind Apache to it (default 8080 locally).
PORT="${PORT:-8080}"
sed -i "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:[0-9]*>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Cache is built at boot because it depends on runtime env vars.
php bin/console cache:clear --no-interaction
php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

# Idempotent demo seed: no-op when the catalog already has data
php bin/console app:seed --no-interaction

chown -R www-data:www-data var
exec "$@"
