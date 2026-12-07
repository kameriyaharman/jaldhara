#!/usr/bin/env bash
# Builds a ready-to-upload folder: build/public_html  (frontend + api + .htaccess)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/build/public_html"
rm -rf "$ROOT/build" && mkdir -p "$OUT/uploads"
( cd "$ROOT/frontend" && npm ci --no-audit --no-fund && npm run build )
cp -r "$ROOT/frontend/dist/." "$OUT/"
# PHP libraries for bill scan (Claude). Needs composer on the build machine.
( cd "$ROOT/api" && composer install --no-dev --no-interaction --optimize-autoloader )
rsync -a --exclude config.php "$ROOT/api/" "$OUT/api/"
cp "$ROOT/public/.htaccess" "$OUT/.htaccess"
cp "$ROOT/public/uploads.htaccess" "$OUT/uploads/.htaccess"
( cd "$ROOT/build" && zip -qr jaldhara-crm.zip public_html )
echo "Ready: $OUT  (zip: build/jaldhara-crm.zip)"
