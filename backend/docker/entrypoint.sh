#!/bin/sh
set -e

# Render injects $PORT; bind Apache to it (default 8080 locally).
PORT="${PORT:-8080}"
sed -i "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:[0-9]*>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Cache is built at boot because it depends on runtime env vars.
php bin/console cache:clear --no-interaction
php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

# Idempotent seed (no-op if data exists). Command is added in a later milestone.
if php bin/console list app 2>/dev/null | grep -q "app:seed"; then
  php bin/console app:seed --no-interaction
fi

chown -R www-data:www-data var
exec "$@"
