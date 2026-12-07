<?php
declare(strict_types=1);

const DUE_SQL = "SELECT s.id, s.bill_no, s.sale_date, s.work, s.total, s.paid, (s.total-s.paid) balance, s.due_date, s.promise_date, s.pay_token,
    DATEDIFF(CURDATE(), s.sale_date) days, c.id customer_id, c.name customer_name, c.mobile customer_mobile, c.village customer_village, c.type customer_type,
    (SELECT MAX(sent_at) FROM reminders r WHERE r.sale_id=s.id) last_reminder,
    (SELECT COUNT(*) FROM reminders r WHERE r.sale_id=s.id) reminder_count
  FROM sales s JOIN customers c ON c.id=s.customer_id
  WHERE s.doc_type='invoice' AND s.status='final' AND s.total - s.paid > 0.5";

/** Which rule (if any) says this bill should get a reminder today. */
function reminder_rule_today(array $s, array $rules): ?string {
    $today = date('Y-m-d');
    $last = $s['last_reminder'] ? substr($s['last_reminder'], 0, 10) : null;
    if ($last === $today) return null;
    if ($s['promise_date'] && $s['promise_date'] >= $today) return null;
    $due = $s['due_date'] ?: $s['sale_date'];
    $since = (int) floor((strtotime($today) - strtotime($due)) / 86400);
    if (!empty($rules['owner_30']) && $since >= 30 && (!$last || $last < date('Y-m-d', strtotime('-7 days')))) return 'owner_30';
    if (!empty($rules['on_due']) && $since === 0) return 'on_due';
    if (!empty($rules['every_7']) && $since > 0 && (!$last || $last <= date('Y-m-d', strtotime('-7 days')))) return 'every_7';
    if (!empty($rules['harvest']) && in_array((int) date('n'), $rules['harvest_months'] ?? [3, 10], true) && $s['customer_type'] === 'Farmer'
        && (int) date('j') === 1) return 'harvest';
    return null;
}

route('GET', '/reminders', function () {
    require_user();
    $w = ''; $p = [];
    if ($s = qs('search')) { $w = ' AND (c.name LIKE ? OR c.village LIKE ? OR s.bill_no LIKE ?)'; $p = ["%$s%", "%$s%", "%$s%"]; }
    if (qs('overdue')) $w .= ' AND DATEDIFF(CURDATE(), s.sale_date) >= 30';
    $sort = qs('sort') === 'amount' ? 'balance DESC' : 'days DESC';
    $list = rows(DUE_SQL . $w . " ORDER BY $sort", $p);
    $rules = setting_json('reminder_rules');
    foreach ($list as &$r) $r['rule_today'] = reminder_rule_today($r, $rules);
    $all = rows(DUE_SQL);
    $over = array_filter($all, fn($r) => (int) $r['days'] >= 30);
    return [
        'rows' => $list,
        'stats' => [
            'to_collect' => array_sum(array_column($all, 'balance')),
            'customers' => count(array_unique(array_column($all, 'customer_id'))),
            'overdue' => array_sum(array_column($over, 'balance')),
            'overdue_customers' => count(array_unique(array_column($over, 'customer_id'))),
            'collected_month' => (float) val("SELECT COALESCE(SUM(amount),0) FROM payments WHERE party='customer' AND pay_date >= DATE_FORMAT(CURDATE(),'%Y-%m-01')"),
            'supplier_due' => (float) val('SELECT COALESCE(SUM(total-paid),0) FROM purchases WHERE total-paid > 0.5'),
            'supplier_bills' => (int) val('SELECT COUNT(*) FROM purchases WHERE total-paid > 0.5'),
        ],
        'suppliers' => rows(PURCHASE_LIST_SQL . ' WHERE p.total - p.paid > 0.5 ORDER BY p.due_date'),
        'rules' => $rules,
        'auto_api' => (bool) (setting('wa_api_token') && setting('wa_phone_id')),
    ];
});

/** Build the message + WhatsApp/SMS links and log the reminder. */
route('POST', '/reminders/{saleId}/send', function ($saleId) {
    require_user();
    $s = row(DUE_SQL . ' AND s.id=?', [$saleId]);
    if (!$s) fail('Is bill par koi baki nahi hai');
    $msg = trim((string) (input()['message'] ?? '')) ?: reminder_message($s);
    $channel = input()['channel'] ?? 'WhatsApp';
    $viaApi = $channel === 'WhatsApp' && !empty(input()['auto']) && wa_api_send((string) $s['customer_mobile'], $msg);
    insert('reminders', ['party' => 'customer', 'sale_id' => (int) $saleId, 'customer_id' => $s['customer_id'], 'channel' => $channel, 'message' => $msg,
        'rule_key' => input()['rule'] ?? 'manual', 'status' => $viaApi ? 'sent-api' : 'sent']);
    return ['message' => $msg, 'sent_by_api' => $viaApi, 'whatsapp' => wa_link($s['customer_mobile'], $msg), 'sms' => sms_link($s['customer_mobile'], $msg)];
});

route('GET', '/reminders/{saleId}/preview', function ($saleId) {
    require_user();
    $s = row(DUE_SQL . ' AND s.id=?', [$saleId]);
    if (!$s) fail('Is bill par koi baki nahi hai');
    return ['message' => reminder_message($s), 'history' => rows('SELECT * FROM reminders WHERE sale_id=? ORDER BY sent_at DESC', [$saleId]), 'sale' => $s];
});

route('POST', '/reminders/{saleId}/promise', function ($saleId) {
    require_user();
    q('UPDATE sales SET promise_date=? WHERE id=?', [input()['promise_date'] ?: null, $saleId]);
});

route('PUT', '/reminders/rules', function () {
    require_admin();
    $r = array_merge(setting_json('reminder_rules'), input());
    q('REPLACE INTO settings (k,v) VALUES (?,?)', ['reminder_rules', json_encode($r)]);
    return $r;
});
