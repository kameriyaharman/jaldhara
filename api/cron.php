<?php
// Daily automatic reminders + scheduled offers.
// Shared hosting cPanel → Cron Jobs:   php /home/USER/public_html/api/cron.php   (once a day, e.g. 10:00 AM)
// Without WhatsApp Cloud API settings, this only records which bills are due; staff send them with one tap from the Reminders screen.
declare(strict_types=1);
require __DIR__ . '/lib/core.php';
require __DIR__ . '/lib/settings.php';
require __DIR__ . '/lib/business.php';
function route(...$a) {} // route files only define functions/constants here
foreach (['purchases', 'reminders', 'offers'] as $r) { require_once __DIR__ . "/routes/$r.php"; }
date_default_timezone_set('Asia/Kolkata');

if (PHP_SAPI !== 'cli') {
    if (!cfg('cron_key') || !hash_equals((string) cfg('cron_key'), (string) ($_GET['key'] ?? ''))) { http_response_code(403); exit('forbidden'); }
}
ensure_installed();
$rules = setting_json('reminder_rules');
$api = setting('wa_api_token') && setting('wa_phone_id');
$sent = 0; $queued = 0;
foreach (rows(DUE_SQL) as $s) {
    $rule = reminder_rule_today($s, $rules);
    if (!$rule || $rule === 'owner_30' || !$api) { if ($rule) $queued++; continue; }
    $msg = reminder_message($s);
    if (wa_api_send((string) $s['customer_mobile'], $msg)) {
        insert('reminders', ['party' => 'customer', 'sale_id' => $s['id'], 'customer_id' => $s['customer_id'], 'channel' => 'WhatsApp', 'rule_key' => $rule, 'message' => $msg, 'status' => 'sent-api']);
        $sent++;
    }
}
$offers = 0;
if ($api) foreach (rows("SELECT id FROM offers WHERE scheduled_at IS NOT NULL AND scheduled_at <= NOW()") as $o) $offers += send_offer_batch((int) $o['id'], 500);
echo "reminders sent: $sent, waiting for one-tap send: $queued, offer messages sent: $offers\n";
