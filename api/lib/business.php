<?php
// Business rules: bill totals, stock movement, payments, message templates.
declare(strict_types=1);

/** Compute line amounts + totals. Lines: description, qty, rate, gst_rate, ... */
function compute_totals(array $lines, string $billType): array {
    $sub = 0.0; $gst = 0.0; $out = [];
    foreach ($lines as $l) {
        $desc = trim((string) ($l['description'] ?? ''));
        if ($desc === '') continue;
        $qty = (float) ($l['qty'] ?? 0);
        $rate = (float) ($l['rate'] ?? 0);
        $amt = round($qty * $rate, 2);
        $gr = $billType === 'GST' ? (float) ($l['gst_rate'] ?? 0) : 0.0;
        $sub += $amt;
        $gst += round($amt * $gr / 100, 2);
        $out[] = [
            'item_id' => !empty($l['item_id']) ? (int) $l['item_id'] : null,
            'description' => $desc,
            'hsn' => $l['hsn'] ?? null,
            'qty' => $qty,
            'unit' => $l['unit'] ?? null,
            'rate' => $rate,
            'gst_rate' => $gr,
            'amount' => $amt,
        ];
    }
    $raw = $sub + $gst;
    $total = round($raw);
    return ['lines' => $out, 'subtotal' => round($sub, 2), 'gst_total' => round($gst, 2), 'round_off' => round($total - $raw, 2), 'total' => $total];
}

/** Move stock for item-linked lines. $sign = -1 for sale, +1 for purchase. */
function move_stock(array $lines, int $sign): void {
    foreach ($lines as $l) {
        if (empty($l['item_id'])) continue;
        q('UPDATE items SET stock = stock + ? WHERE id=? AND is_service=0', [$sign * (float) $l['qty'], (int) $l['item_id']]);
    }
}

function sale_affects_stock(array $sale): bool { return $sale['doc_type'] === 'invoice' && $sale['status'] === 'final'; }

function recalc_sale_paid(int $saleId): void {
    q('UPDATE sales SET paid = (SELECT COALESCE(SUM(amount),0) FROM payments WHERE sale_id=?) WHERE id=?', [$saleId, $saleId]);
}
function recalc_purchase_paid(int $pid): void {
    q('UPDATE purchases SET paid = (SELECT COALESCE(SUM(amount),0) FROM payments WHERE purchase_id=?) WHERE id=?', [$pid, $pid]);
}

function fill_template(string $tpl, array $vars): string {
    foreach ($vars as $k => $v) $tpl = str_replace('{' . $k . '}', (string) $v, $tpl);
    return $tpl;
}

function wa_number(?string $mobile): string {
    $d = preg_replace('/\D/', '', (string) $mobile);
    if (strlen($d) === 10) $d = '91' . $d;
    if (strlen($d) === 11 && $d[0] === '0') $d = '91' . substr($d, 1);
    return $d;
}
function wa_link(?string $mobile, string $text): string {
    $n = wa_number($mobile);
    return 'https://wa.me/' . $n . '?text=' . rawurlencode($text);
}
function sms_link(?string $mobile, string $text): string {
    return 'sms:' . preg_replace('/\D/', '', (string) $mobile) . '?body=' . rawurlencode($text);
}

function sale_pay_token(array $sale): string {
    if (!empty($sale['pay_token'])) return $sale['pay_token'];
    $t = token(16);
    q('UPDATE sales SET pay_token=? WHERE id=?', [$t, $sale['id']]);
    return $t;
}

function reminder_message(array $sale): string {
    $balance = (float) $sale['total'] - (float) $sale['paid'];
    $first = explode(' ', trim((string) $sale['customer_name']))[0] ?? '';
    return fill_template((string) setting('reminder_template'), [
        'name' => $first,
        'full_name' => $sale['customer_name'],
        'business' => setting('business_name_hi'),
        'bill_no' => $sale['bill_no'],
        'work' => $sale['work'] ?: 'बिल',
        'balance' => money($balance),
        'total' => money((float) $sale['total']),
        'link' => base_url() . '/p/' . sale_pay_token($sale),
    ]);
}

/** Send a WhatsApp text through Meta Cloud API if configured. Returns true on success. */
function wa_api_send(string $mobile, string $text): bool {
    $tok = setting('wa_api_token'); $pid = setting('wa_phone_id');
    if (!$tok || !$pid || !function_exists('curl_init')) return false;
    $body = ['messaging_product' => 'whatsapp', 'to' => wa_number($mobile)];
    $tpl = setting('wa_template');
    if ($tpl) {
        // Business-initiated messages need an approved template with one body parameter.
        $body['type'] = 'template';
        $body['template'] = ['name' => $tpl, 'language' => ['code' => 'hi'], 'components' => [['type' => 'body', 'parameters' => [['type' => 'text', 'text' => mb_substr($text, 0, 1000)]]]]];
    } else {
        $body['type'] = 'text';
        $body['text'] = ['body' => $text];
    }
    $ch = curl_init("https://graph.facebook.com/v20.0/$pid/messages");
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $tok, 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE)]);
    curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $code >= 200 && $code < 300;
}

const SALE_LIST_SQL = "SELECT s.*, c.name customer_name, c.mobile customer_mobile, c.village customer_village,
    (s.total - s.paid) balance, DATEDIFF(CURDATE(), s.sale_date) days
    FROM sales s JOIN customers c ON c.id = s.customer_id";

/** Status label of a job (sale with a job number), as on the dashboard. */
function job_status(array $s): string {
    if ($s['doc_type'] === 'estimate') return 'Estimate';
    if ($s['status'] === 'draft') return !empty($s['depth_ft']) && empty($s['cert_no']) ? 'Test pending' : 'Draft';
    if (!empty($s['depth_ft']) && empty($s['cert_no'])) return 'Test pending';
    if ((float) $s['total'] - (float) $s['paid'] > 0.5) return 'Payment due';
    if (!empty($s['cert_no'])) return 'Certificate done';
    return 'Billed';
}
