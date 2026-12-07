# Jaldhara CRM — single container: React build + PHP API on Apache (used for Railway / any Docker host)
FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM composer:2 AS vendor
WORKDIR /app
COPY api/composer.json api/composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --optimize-autoloader --ignore-platform-reqs

FROM php:8.3-apache
RUN docker-php-ext-install pdo_mysql \
 && a2dismod -f mpm_event mpm_worker || true \
 && a2enmod mpm_prefork rewrite headers \
 && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf \
 && { echo 'upload_max_filesize=16M'; echo 'post_max_size=16M'; echo 'max_execution_time=180'; echo 'memory_limit=256M'; echo 'expose_php=Off'; echo 'display_errors=Off'; echo 'log_errors=On'; } > /usr/local/etc/php/conf.d/jaldhara.ini
WORKDIR /var/www/html
COPY --from=web /app/dist/ ./
COPY api/ ./api/
COPY --from=vendor /app/vendor/ ./api/vendor/
COPY public/.htaccess ./.htaccess
COPY docker/start.sh /usr/local/bin/start-jaldhara
RUN rm -f api/config.php && mkdir -p /data/uploads && chown -R www-data:www-data /data /var/www/html && chmod +x /usr/local/bin/start-jaldhara
ENV UPLOAD_DIR=/data/uploads
CMD ["start-jaldhara"]
