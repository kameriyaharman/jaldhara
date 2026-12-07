# Jaldhara Borewells & Pump — CRM

Customer database, **Jal Kshamta Pramaan Patra** (water capacity certificate on the Jaldhara letterhead with QR + videos),
sales / purchase entry with stock, GST & non-GST bills, payment reminders and offer alerts — on computer and mobile.

| Part | Tech | Folder |
|---|---|---|
| Backend API | Plain PHP 8.1+ with PDO + MySQL / MariaDB (no framework, no Composer) | `api/` |
| Frontend | React 18 + Vite, built to static files | `frontend/` |
| Database | MySQL 5.7+ / MariaDB 10.4+ (tables auto-created on first request) | `api/schema.sql` |

## Screens

Dashboard · Customer database (profile, borewells with GPS, work & payment history, Excel export) ·
Jal Kshamta Pramaan Patra (entry form with all client fields, strata table, drilling & pump video upload up to 200 MB,
A4 print / PDF / WhatsApp, QR verify page) · Sales entry (slab-wise drilling rate per foot, casing, pump, cable, fittings,
part payment, due date, estimate → bill) · Purchase entry (supplier bills, photo copy, stock goes up) · Stock (low-stock alerts) ·
Bills (GST / non-GST invoice, Hindi / English, A4 / thermal, UPI QR for balance) · Payment reminders (Hindi WhatsApp message with
UPI pay link, promise dates, auto rules, supplier dues) · Offer alerts (customer groups, per-customer send, results) · Reports
(month-wise, GST summary, dues ageing, top items, village-wise) · Settings (business details, dropdown masters, drilling rates,
message templates, users).

Mobile: same app with bottom navigation (Home · Customers · Entry · Bills · Dues). Can be "Add to Home screen".

## Deploy on Linux shared hosting (cPanel / Hostinger / etc.)

1. **Build** (on any computer with Node 18+): `./scripts/build.sh` → creates `build/public_html/` and `build/jaldhara-crm.zip`.
2. In cPanel → **MySQL Databases**: create a database + user, give the user all privileges.
3. Upload the **contents** of `build/public_html/` to the site root (e.g. `public_html/` or the folder of a subdomain like `crm.jaldharaborewells.in`).
   The app must be at the root of a domain / subdomain (not in a sub-folder).
4. Copy `api/config.sample.php` → `api/config.php` and fill in the DB name, user, password and `app_url`.
5. Open the site → login **admin / admin123** (or the `admin_password` you set) → change it in *Settings → My password*.
   Tables are created automatically on the first visit (or import `api/schema.sql` in phpMyAdmin).
6. Optional — cPanel → **Cron Jobs**, once a day: `php /home/USER/public_html/api/cron.php`
   (sends automatic reminders / scheduled offers if the WhatsApp Cloud API is set in Settings).

Uploaded videos and photos go to `uploads/` next to `api/` (blocked from direct access, served through `api/files/<token>`).
Videos are uploaded in 4 MB pieces, so the host's small PHP upload limit is fine.

## Deploy with Docker / Railway

`Dockerfile` builds the frontend and runs everything on Apache. Environment variables:

| Variable | Meaning |
|---|---|
| `DB_HOST` `DB_PORT` `DB_NAME` `DB_USER` `DB_PASS` | MySQL connection (Railway's `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE`, `MYSQLUSER`, `MYSQLPASSWORD` also work) |
| `APP_URL` | Public URL (used in WhatsApp links and certificate QR codes) |
| `ADMIN_PASSWORD` | First admin password (only used when the database is empty) |
| `UPLOAD_DIR` | Where videos/photos are stored — mount a volume here (default `/data/uploads`) |

## WhatsApp & SMS

Without any paid service every reminder, bill, certificate and offer opens WhatsApp (or SMS) with the Hindi message ready —
one tap to send. For fully automatic sending, add a Meta **WhatsApp Cloud API** token, phone number ID and an approved
template in *Settings → WhatsApp API*; the daily cron then sends reminders and scheduled offers by itself.

## Local development

```bash
# MySQL running locally, then:
cp api/config.sample.php api/config.php        # set DB details
cd frontend && npm install && npm run build && cd ..
php -S 127.0.0.1:8080 dev-router.php          # app + API on http://127.0.0.1:8080
python3 scripts/seed_demo.py http://127.0.0.1:8080/api admin admin123   # optional demo data
# For hot reload: (cd frontend && npm run dev) → http://localhost:5173 (proxies /api to :8080)
```
