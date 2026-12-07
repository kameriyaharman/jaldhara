<?php
declare(strict_types=1);

const PURCHASE_LIST_SQL = "SELECT p.*, s.name supplier_name, s.mobile supplier_mobile, (p.total-p.paid) balance FROM purchases p JOIN suppliers s ON s.id=p.supplier_id";

function load_purchase(int $id): array {
    $p = row(PURCHASE_LIST_SQL . ' WHERE p.id=?', [$id]);
    if (!$p) fail('Purchase nahi mila', 404);
    $p['lines'] = rows('SELECT * FROM purchase_items WHERE purchase_id=? ORDER BY id', [$id]);
    $p['payments'] = rows('SELECT * FROM payments WHERE purchase_id=? ORDER BY pay_date, id', [$id]);
    return $p;
}

/** Resolve supplier: existing id, or create from supplier_name. */
function purchase_supplier(array $in): int {
    if (!empty($in['supplier_id'])) return (int) $in['supplier_id'];
    $name = trim((string) ($in['supplier_name'] ?? ''));
    if ($name === '') fail('Supplier chunein');
    return (int) (val('SELECT id FROM suppliers WHERE name=?', [$name]) ?: insert('suppliers', ['name' => $name]));
}

/** Auto-create items typed freely in a purchase so stock is tracked. Updates buy rate. */
function link_purchase_items(array $lines): array {
    foreach ($lines as &$l) {
        if (empty($l['item_id'])) {
            $ex = val('SELECT id FROM items WHERE name=? AND active=1', [$l['description']]);
            $l['item_id'] = $ex ? (int) $ex : insert('items', ['name' => $l['description'], 'unit' => $l['unit'] ?: 'pc', 'gst_rate' => $l['gst_rate'], 'buy_rate' => $l['rate']]);
        }
        q('UPDATE items SET buy_rate=? WHERE id=?', [$l['rate'], $l['item_id']]);
    }
    return $lines;
}

function save_purchase(?int $id): array {
    require_user();
    $in = input();
    $billType = ($in['bill_type'] ?? 'GST') === 'NONGST' ? 'NONGST' : 'GST';
    $tot = compute_totals($in['lines'] ?? [], $billType);
    if (!$tot['lines']) fail('Kam se kam ek item daalein');
    db()->beginTransaction();
    $lines = link_purchase_items($tot['lines']);
    $date = $in['purchase_date'] ?? date('Y-m-d');
    $credit = (int) ($in['credit_days'] ?? 0);
    $d = ['supplier_id' => purchase_supplier($in), 'supplier_bill_no' => $in['supplier_bill_no'] ?? null, 'bill_type' => $billType,
        'purchase_date' => $date, 'subtotal' => $tot['subtotal'], 'gst_total' => $tot['gst_total'], 'round_off' => $tot['round_off'], 'total' => $tot['total'],
        'credit_days' => $credit, 'due_date' => ($in['due_date'] ?? null) ?: date('Y-m-d', strtotime("$date +$credit days")),
        'photo' => $in['photo'] ?? null, 'notes' => $in['notes'] ?? null];
    if ($id) {
        move_stock(rows('SELECT item_id, qty FROM purchase_items WHERE purchase_id=?', [$id]), -1);
        update('purchases', $id, $d);
        q('DELETE FROM purchase_items WHERE purchase_id=?', [$id]);
    } else {
        $id = insert('purchases', $d);
    }
    foreach ($lines as $l) { unset($l['hsn']); insert('purchase_items', $l + ['purchase_id' => $id]); }
    move_stock($lines, +1);
    foreach ($in['payments'] ?? [] as $p) {
        if ((float) ($p['amount'] ?? 0) > 0) insert('payments', ['party' => 'supplier', 'purchase_id' => $id, 'pay_date' => $p['pay_date'] ?? $date, 'amount' => (float) $p['amount'], 'mode' => $p['mode'] ?? 'Cash']);
    }
    recalc_purchase_paid($id);
    db()->commit();
    return load_purchase($id);
}

route('GET', '/purchases', function () {
    require_user();
    $w = ['1=1']; $p = [];
    if ($s = qs('search')) { $w[] = '(p.supplier_bill_no LIKE ? OR s.name LIKE ?)'; array_push($p, "%$s%", "%$s%"); }
    if ($f = qs('from')) { $w[] = 'p.purchase_date >= ?'; $p[] = $f; }
    if ($to = qs('to')) { $w[] = 'p.purchase_date <= ?'; $p[] = $to; }
    if (qs('due')) $w[] = 'p.total - p.paid > 0';
    $per = min(500, max(5, (int) qs('per', 10))); $page = max(1, (int) qs('page', 1));
    $where = implode(' AND ', $w);
    return ['rows' => rows(PURCHASE_LIST_SQL . " WHERE $where ORDER BY p.purchase_date DESC, p.id DESC LIMIT $per OFFSET " . (($page - 1) * $per), $p),
        'total' => (int) val("SELECT COUNT(*) FROM purchases p JOIN suppliers s ON s.id=p.supplier_id WHERE $where", $p), 'page' => $page, 'per' => $per];
});
route('GET', '/purchases/{id}', fn($id) => (require_user()) ? load_purchase((int) $id) : null);
route('POST', '/purchases', fn() => save_purchase(null));
route('PUT', '/purchases/{id}', fn($id) => save_purchase((int) $id));
route('DELETE', '/purchases/{id}', function ($id) {
    require_admin();
    db()->beginTransaction();
    move_stock(rows('SELECT item_id, qty FROM purchase_items WHERE purchase_id=?', [$id]), -1);
    q('DELETE FROM purchases WHERE id=?', [$id]);
    db()->commit();
});
route('POST', '/purchases/{id}/payments', function ($id) {
    require_user();
    $amt = (float) req('amount');
    if ($amt <= 0) fail('Rakam sahi daalein');
    insert('payments', ['party' => 'supplier', 'purchase_id' => (int) $id, 'pay_date' => input()['pay_date'] ?? date('Y-m-d'), 'amount' => $amt, 'mode' => input()['mode'] ?? 'Cash', 'note' => input()['note'] ?? null]);
    recalc_purchase_paid((int) $id);
    return load_purchase((int) $id);
});

/** Combined register of sale + purchase bills (Bills screen). */
route('GET', '/bills', function () {
    require_user();
    $type = qs('type', 'all');
    $s = qs('search'); $from = qs('from'); $to = qs('to');
    $parts = []; $p = [];
    if ($type !== 'purchase') {
        $w = ['1=1'];
        if ($s) { $w[] = '(s.bill_no LIKE ? OR c.name LIKE ?)'; array_push($p, "%$s%", "%$s%"); }
        if ($from) { $w[] = 's.sale_date>=?'; $p[] = $from; }
        if ($to) { $w[] = 's.sale_date<=?'; $p[] = $to; }
        if ($type === 'estimate') $w[] = "s.doc_type='estimate'"; elseif ($type === 'sale') $w[] = "s.doc_type='invoice'";
        $parts[] = "SELECT 'sale' kind, s.id, s.bill_no, s.sale_date dt, c.name party, s.doc_type, s.bill_type, s.status, s.total, s.paid, s.due_date, s.created_at FROM sales s JOIN customers c ON c.id=s.customer_id WHERE " . implode(' AND ', $w);
    }
    if ($type === 'all' || $type === 'purchase') {
        $w = ['1=1'];
        if ($s) { $w[] = '(p.supplier_bill_no LIKE ? OR su.name LIKE ?)'; array_push($p, "%$s%", "%$s%"); }
        if ($from) { $w[] = 'p.purchase_date>=?'; $p[] = $from; }
        if ($to) { $w[] = 'p.purchase_date<=?'; $p[] = $to; }
        $parts[] = "SELECT 'purchase' kind, p.id, p.supplier_bill_no bill_no, p.purchase_date dt, su.name party, 'purchase' doc_type, p.bill_type, 'final' status, p.total, p.paid, p.due_date, p.created_at FROM purchases p JOIN suppliers su ON su.id=p.supplier_id WHERE " . implode(' AND ', $w);
    }
    $per = min(500, max(5, (int) qs('per', 10))); $page = max(1, (int) qs('page', 1));
    $u = implode(' UNION ALL ', $parts);
    return ['rows' => rows("SELECT * FROM ($u) x ORDER BY dt DESC, created_at DESC LIMIT $per OFFSET " . (($page - 1) * $per), $p),
        'total' => (int) val("SELECT COUNT(*) FROM ($u) x", $p), 'page' => $page, 'per' => $per];
});
