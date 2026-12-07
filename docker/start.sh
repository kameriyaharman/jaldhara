#!/bin/sh
# Listen on $PORT (Railway sets it), make sure the uploads volume is writable, then start Apache.
PORT="${PORT:-80}"
# Some hosts (e.g. Railway) end up with two MPMs enabled; mod_php needs prefork only.
rm -f /etc/apache2/mods-enabled/mpm_event.* /etc/apache2/mods-enabled/mpm_worker.*
[ -e /etc/apache2/mods-enabled/mpm_prefork.load ] || a2enmod mpm_prefork >/dev/null
sed -ri "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf
mkdir -p "${UPLOAD_DIR:-/data/uploads}" && chown -R www-data:www-data "${UPLOAD_DIR:-/data/uploads}"
# Optional daily reminders when WhatsApp API is configured: run cron.php every 24h in the background
( while true; do
    sleep 900
    today=$(date +%F)
    if [ "$(date +%H)" -ge 4 ] && [ "$(cat /tmp/cron-last 2>/dev/null)" != "$today" ]; then
      echo "$today" > /tmp/cron-last; php /var/www/html/api/cron.php
    fi
  done ) &
exec apache2-foreground
