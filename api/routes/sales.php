<?php
declare(strict_types=1);

function load_sale(int $id): array {
    $s = row(SALE_LIST_SQL . ' WHERE s.id=?', [$id]);
    if (!$s) fail('Bill nahi mila', 404);
    $s['lines'] = rows('SELECT * FROM sale_items WHERE sale_id=? ORDER BY id', [$id]);
    $s['payments'] = rows('SELECT * FROM payments WHERE sale_id=? ORDER BY pay_date, id', [$id]);
    $s['customer'] = row('SELECT * FROM customers WHERE id=?', [$s['customer_id']]);
    $s['borewell'] = $s['borewell_id'] ? row('SELECT * FROM borewells WHERE id=?', [$s['borewell_id']]) : null;
    $s['certificate'] = row('SELECT id, cert_no FROM certificates WHERE sale_id=? OR (borewell_id IS NOT NULL AND borewell_id=?) ORDER BY id DESC LIMIT 1', [$id, $s['borewell_id'] ?? 0]);
    $s['reminders'] = rows('SELECT * FROM reminders WHERE sale_id=? ORDER BY sent_at DESC', [$id]);
    $s['pay_link'] = base_url() . '/p/' . sale_pay_token($s);
    return $s;
}

/** Create or update the borewell attached to a sale. */
function save_sale_borewell(array $in, int $customerId, ?int $existingId): ?int {
    if (!empty($in['borewell']) && is_array($in['borewell'])) {
        $b = pick($in['borewell'], BOREWELL_FIELDS);
        if (!array_filter($b)) return $existingId;
        $bid = !empty($in['borewell']['id']) ? (int) $in['borewell']['id'] : $existingId;
        if ($bid && val('SELECT customer_id FROM borewells WHERE id=?', [$bid]) == $customerId) { update('borewells', $bid, $b); return $bid; }
        return insert('borewells', $b + ['customer_id' => $customerId]);
    }
    return !empty($in['borewell_id']) ? (int) $in['borewell_id'] : $existingId;
}

function add_payments(int $saleId, array $payments, string $date): void {
    foreach ($payments as $p) {
        $amt = (float) ($p['amount'] ?? 0);
        if ($amt <= 0) continue;
        insert('payments', ['party' => 'customer', 'sale_id' => $saleId, 'pay_date' => $p['pay_date'] ?? $date, 'amount' => $amt, 'mode' => $p['mode'] ?? 'Cash', 'note' => $p['note'] ?? null]);
    }
    recalc_sale_paid($saleId);
}

route('GET', '/sales', function () {
    require_user();
    $w = ['1=1']; $p = [];
    if ($t = qs('doc_type')) { $w[] = 's.doc_type=?'; $p[] = $t; }
    if ($c = qs('customer_id')) { $w[] = 's.customer_id=?'; $p[] = $c; }
    if ($s = qs('search')) { $w[] = '(s.bill_no LIKE ? OR s.job_no LIKE ? OR c.name LIKE ? OR c.mobile LIKE ?)'; array_push($p, "%$s%", "%$s%", "%$s%", "%$s%"); }
    if ($f = qs('from')) { $w[] = 's.sale_date >= ?'; $p[] = $f; }
    if ($to = qs('to')) { $w[] = 's.sale_date <= ?'; $p[] = $to; }
    if (qs('due')) $w[] = "s.total - s.paid > 0 AND s.doc_type='invoice' AND s.status='final'";
    $per = min(500, max(5, (int) qs('per', 10))); $page = max(1, (int) qs('page', 1));
    $where = implode(' AND ', $w);
    $total = (int) val("SELECT COUNT(*) FROM sales s JOIN customers c ON c.id=s.customer_id WHERE $where", $p);
    return ['rows' => rows(SALE_LIST_SQL . " WHERE $where ORDER BY s.sale_date DESC, s.id DESC LIMIT $per OFFSET " . (($page - 1) * $per), $p), 'total' => $total, 'page' => $page, 'per' => $per];
});

route('GET', '/sales/next-numbers', function () {
    require_user();
    return ['bill_no' => next_no('sales', 'bill_no', setting('prefix_sale')), 'estimate_no' => next_no('sales', 'bill_no', setting('prefix_estimate')), 'job_no' => next_no('sales', 'job_no', setting('prefix_job'), 3)];
});

route('GET', '/sales/{id}', fn($id) => (require_user()) ? load_sale((int) $id) : null);

route('POST', '/sales', function () {
    $u = require_user();
    $in = input();
    $cid = (int) req('customer_id');
    if (!val('SELECT id FROM customers WHERE id=?', [$cid])) fail('Customer chunein');
    $docType = ($in['doc_type'] ?? 'invoice') === 'estimate' ? 'estimate' : 'invoice';
    $billType = ($in['bill_type'] ?? 'GST') === 'NONGST' ? 'NONGST' : 'GST';
    $status = ($in['status'] ?? 'final') === 'draft' ? 'draft' : 'final';
    $tot = compute_totals($in['lines'] ?? [], $billType);
    if (!$tot['lines']) fail('Kam se kam ek item / kaam daalein');
    db()->beginTransaction();
    $bid = save_sale_borewell($in, $cid, null);
    $sale = [
        'doc_type' => $docType, 'bill_type' => $billType, 'status' => $status,
        'bill_no' => $docType === 'estimate' ? next_no('sales', 'bill_no', setting('prefix_estimate')) : next_no('sales', 'bill_no', setting('prefix_sale')),
        'job_no' => $docType === 'invoice' ? next_no('sales', 'job_no', setting('prefix_job'), 3) : null,
        'customer_id' => $cid, 'borewell_id' => $bid, 'offer_id' => ($in['offer_id'] ?? null) ?: null,
        'sale_date' => $in['sale_date'] ?? date('Y-m-d'), 'work' => $in['work'] ?? null,
        'subtotal' => $tot['subtotal'], 'gst_total' => $tot['gst_total'], 'round_off' => $tot['round_off'], 'total' => $tot['total'],
        'due_date' => ($in['due_date'] ?? null) ?: null, 'notes' => $in['notes'] ?? null, 'pay_token' => token(16), 'created_by' => $u['id'],
    ];
    if (empty($sale['work'])) $sale['work'] = mb_substr(implode(' + ', array_column(array_slice($tot['lines'], 0, 3), 'description')), 0, 250);
    $id = insert('sales', $sale);
    foreach ($tot['lines'] as $l) insert('sale_items', $l + ['sale_id' => $id]);
    if (sale_affects_stock($sale)) move_stock($tot['lines'], -1);
    if ($docType === 'invoice') add_payments($id, $in['payments'] ?? [], $sale['sale_date']);
    if (!empty($in['offer_id'])) q("UPDATE offer_recipients SET status='enquiry' WHERE offer_id=? AND customer_id=?", [$in['offer_id'], $cid]);
    db()->commit();
    return load_sale($id);
});

route('PUT', '/sales/{id}', function ($id) {
    require_user();
    $id = (int) $id; $in = input();
    $old = row('SELECT * FROM sales WHERE id=?', [$id]);
    if (!$old) fail('Bill nahi mila', 404);
    if ($old['status'] === 'cancelled') fail('Cancelled bill badla nahi ja sakta');
    $billType = ($in['bill_type'] ?? $old['bill_type']) === 'NONGST' ? 'NONGST' : 'GST';
    $tot = compute_totals($in['lines'] ?? [], $billType);
    if (!$tot['lines']) fail('Kam se kam ek item / kaam daalein');
    db()->beginTransaction();
    if (sale_affects_stock($old)) move_stock(rows('SELECT item_id, qty FROM sale_items WHERE sale_id=?', [$id]), +1);
    $cid = (int) ($in['customer_id'] ?? $old['customer_id']);
    $bid = save_sale_borewell($in, $cid, $old['borewell_id'] ? (int) $old['borewell_id'] : null);
    $status = ($in['status'] ?? $old['status']) === 'draft' ? 'draft' : 'final';
    $d = ['bill_type' => $billType, 'status' => $status, 'customer_id' => $cid, 'borewell_id' => $bid,
        'sale_date' => $in['sale_date'] ?? $old['sale_date'], 'work' => $in['work'] ?? $old['work'], 'offer_id' => $in['offer_id'] ?? $old['offer_id'] ?: null,
        'subtotal' => $tot['subtotal'], 'gst_total' => $tot['gst_total'], 'round_off' => $tot['round_off'], 'total' => $tot['total'],
        'due_date' => ($in['due_date'] ?? $old['due_date']) ?: null, 'notes' => $in['notes'] ?? $old['notes']];
    update('sales', $id, $d);
    q('DELETE FROM sale_items WHERE sale_id=?', [$id]);
    foreach ($tot['lines'] as $l) insert('sale_items', $l + ['sale_id' => $id]);
    if (sale_affects_stock(['doc_type' => $old['doc_type'], 'status' => $status])) move_stock($tot['lines'], -1);
    if ($old['doc_type'] === 'invoice') add_payments($id, $in['payments'] ?? [], $d['sale_date']);
    db()->commit();
    return load_sale($id);
});

/** Estimate / quotation → invoice in one click. */
route('POST', '/sales/{id}/convert', function ($id) {
    require_user();
    $s = row('SELECT * FROM sales WHERE id=?', [$id]);
    if (!$s || $s['doc_type'] !== 'estimate') fail('Sirf estimate ko bill banaya ja sakta hai');
    db()->beginTransaction();
    update('sales', (int) $id, ['doc_type' => 'invoice', 'status' => 'final', 'bill_no' => next_no('sales', 'bill_no', setting('prefix_sale')),
        'job_no' => next_no('sales', 'job_no', setting('prefix_job'), 3), 'sale_date' => date('Y-m-d')]);
    move_stock(rows('SELECT item_id, qty FROM sale_items WHERE sale_id=?', [$id]), -1);
    db()->commit();
    return load_sale((int) $id);
});

route('POST', '/sales/{id}/cancel', function ($id) {
    require_admin();
    $s = row('SELECT * FROM sales WHERE id=?', [$id]);
    if (!$s || $s['status'] === 'cancelled') fail('Bill nahi mila');
    db()->beginTransaction();
    if (sale_affects_stock($s)) move_stock(rows('SELECT item_id, qty FROM sale_items WHERE sale_id=?', [$id]), +1);
    q('DELETE FROM payments WHERE sale_id=?', [$id]);
    update('sales', (int) $id, ['status' => 'cancelled', 'paid' => 0]);
    db()->commit();
});

route('POST', '/sales/{id}/payments', function ($id) {
    require_user();
    $s = row('SELECT * FROM sales WHERE id=?', [$id]);
    if (!$s) fail('Bill nahi mila', 404);
    $amt = (float) req('amount');
    if ($amt <= 0) fail('Rakam sahi daalein');
    add_payments((int) $id, [['amount' => $amt, 'mode' => input()['mode'] ?? 'Cash', 'pay_date' => input()['pay_date'] ?? date('Y-m-d'), 'note' => input()['note'] ?? null]], date('Y-m-d'));
    q('UPDATE sales SET promise_date=NULL WHERE id=?', [$id]);
    return load_sale((int) $id);
});

route('DELETE', '/payments/{id}', function ($id) {
    require_admin();
    $p = row('SELECT * FROM payments WHERE id=?', [$id]);
    if (!$p) fail('Payment nahi mila', 404);
    q('DELETE FROM payments WHERE id=?', [$id]);
    if ($p['sale_id']) recalc_sale_paid((int) $p['sale_id']);
    if ($p['purchase_id']) recalc_purchase_paid((int) $p['purchase_id']);
});

route('GET', '/sales/{id}/share', function ($id) {
    require_user();
    $s = load_sale((int) $id);
    $msg = fill_template((string) setting('bill_template'), [
        'name' => explode(' ', trim($s['customer_name']))[0], 'business' => setting('business_name_hi'), 'bill_no' => $s['bill_no'],
        'total' => money((float) $s['total']), 'balance' => money((float) $s['balance']), 'link' => $s['pay_link'],
    ]);
    return ['message' => $msg, 'whatsapp' => wa_link($s['customer_mobile'], $msg), 'sms' => sms_link($s['customer_mobile'], $msg)];
});
