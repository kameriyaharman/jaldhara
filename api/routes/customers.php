<?php
declare(strict_types=1);

const CUSTOMER_FIELDS = ['name', 'father_name', 'mobile', 'alt_mobile', 'type', 'caste', 'village', 'block', 'district', 'state', 'address', 'land', 'gstin', 'birthday', 'notes'];
const BOREWELL_FIELDS = ['drilled_on', 'depth_ft', 'size', 'casing_ft', 'casing_type', 'water_flow', 'static_level_ft', 'pump_hp', 'pump_details', 'cable_m', 'pump_installed_on', 'service_due', 'lat', 'lng', 'notes'];

/** Build WHERE for the customer list from query string filters. */
function customer_filter(): array {
    $w = ['1=1']; $p = [];
    if ($s = qs('search')) {
        $w[] = '(c.name LIKE ? OR c.mobile LIKE ? OR c.village LIKE ? OR c.father_name LIKE ? OR c.id = ?)';
        array_push($p, "%$s%", "%$s%", "%$s%", "%$s%", (int) preg_replace('/\D/', '', $s));
    }
    if ($v = qs('village')) { $w[] = 'c.village = ?'; $p[] = $v; }
    if ($t = qs('type')) { $w[] = 'c.type = ?'; $p[] = $t; }
    if (qs('balance') === 'due') $w[] = 'bal.balance > 0';
    if (qs('balance') === 'clear') $w[] = 'COALESCE(bal.balance,0) <= 0';
    if (qs('service') === 'due') $w[] = 'EXISTS (SELECT 1 FROM borewells b2 WHERE b2.customer_id=c.id AND b2.service_due IS NOT NULL AND b2.service_due <= DATE_ADD(CURDATE(), INTERVAL 30 DAY))';
    return [implode(' AND ', $w), $p];
}

const CUSTOMER_LIST_SQL = "SELECT c.*,
    (SELECT COUNT(*) FROM borewells b WHERE b.customer_id=c.id) borewells,
    (SELECT MAX(s.sale_date) FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice') last_work,
    COALESCE(bal.balance,0) balance
  FROM customers c
  LEFT JOIN (SELECT customer_id, SUM(total-paid) balance FROM sales WHERE doc_type='invoice' AND status='final' GROUP BY customer_id) bal ON bal.customer_id=c.id";

route('GET', '/customers', function () {
    require_user();
    [$where, $p] = customer_filter();
    $per = min(500, max(5, (int) qs('per', 10)));
    $page = max(1, (int) qs('page', 1));
    $total = (int) val("SELECT COUNT(*) FROM customers c LEFT JOIN (SELECT customer_id, SUM(total-paid) balance FROM sales WHERE doc_type='invoice' AND status='final' GROUP BY customer_id) bal ON bal.customer_id=c.id WHERE $where", $p);
    $sort = ['name' => 'c.name', 'balance' => 'balance DESC', 'last' => 'last_work DESC'][qs('sort', '')] ?? 'c.id DESC';
    $list = rows(CUSTOMER_LIST_SQL . " WHERE $where ORDER BY $sort LIMIT $per OFFSET " . (($page - 1) * $per), $p);
    return [
        'rows' => $list, 'total' => $total, 'page' => $page, 'per' => $per,
        'summary' => ['customers' => (int) val('SELECT COUNT(*) FROM customers'), 'borewells' => (int) val('SELECT COUNT(*) FROM borewells')],
    ];
});

route('GET', '/customers/export', function () {
    require_user();
    [$where, $p] = customer_filter();
    $list = rows(CUSTOMER_LIST_SQL . " WHERE $where ORDER BY c.id", $p);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="jaldhara-customers-' . date('Y-m-d') . '.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows Hindi correctly
    fputcsv($out, ['ID', 'Name', 'Father', 'Mobile', 'Type', 'Village', 'Block', 'District', 'Borewells', 'Last work', 'Balance']);
    foreach ($list as $r) fputcsv($out, ['C-' . (1000 + $r['id']), $r['name'], $r['father_name'], $r['mobile'], $r['type'], $r['village'], $r['block'], $r['district'], $r['borewells'], $r['last_work'], $r['balance']]);
    exit;
});

route('GET', '/customers/villages', function () {
    require_user();
    return array_column(rows("SELECT village, COUNT(*) n FROM customers WHERE village IS NOT NULL AND village<>'' GROUP BY village ORDER BY village"), 'n', 'village');
});

route('GET', '/customers/{id}', function ($id) {
    require_user();
    $c = row(CUSTOMER_LIST_SQL . ' WHERE c.id=?', [$id]);
    if (!$c) fail('Customer nahi mila', 404);
    $c['borewells_list'] = rows('SELECT b.*, (SELECT cert_no FROM certificates WHERE borewell_id=b.id ORDER BY id DESC LIMIT 1) cert_no FROM borewells b WHERE customer_id=? ORDER BY COALESCE(drilled_on, created_at) DESC', [$id]);
    $c['history'] = rows("SELECT id, doc_type, bill_no, sale_date, work, total, paid, total-paid balance, status FROM sales WHERE customer_id=? ORDER BY sale_date DESC, id DESC", [$id]);
    $c['certificates'] = rows('SELECT id, cert_no, cert_date, total_depth FROM certificates WHERE customer_id=? ORDER BY id DESC', [$id]);
    return $c;
});

route('POST', '/customers', function () {
    require_user();
    $d = pick(input(), CUSTOMER_FIELDS);
    if (empty($d['name'])) fail('Naam zaroori hai');
    if (!empty($d['mobile']) && ($dup = row('SELECT id,name FROM customers WHERE mobile=?', [$d['mobile']])) && empty(input()['allow_duplicate'])) {
        fail("Ye mobile pehle se {$dup['name']} (C-{$dup['id']}) ke naam par hai", 409);
    }
    $id = insert('customers', $d);
    if (!empty(input()['borewell']) && is_array(input()['borewell'])) {
        $b = pick(input()['borewell'], BOREWELL_FIELDS);
        if (array_filter($b)) insert('borewells', $b + ['customer_id' => $id]);
    }
    return ['id' => $id];
});

route('PUT', '/customers/{id}', function ($id) {
    require_user();
    update('customers', (int) $id, pick(input(), CUSTOMER_FIELDS));
});

route('DELETE', '/customers/{id}', function ($id) {
    require_admin();
    if (val('SELECT COUNT(*) FROM sales WHERE customer_id=?', [$id]) || val('SELECT COUNT(*) FROM certificates WHERE customer_id=?', [$id])) {
        fail('Is customer ke bill / certificate hain, delete nahi ho sakta');
    }
    q('DELETE FROM customers WHERE id=?', [$id]);
});

// ---- Borewells ----
route('POST', '/customers/{id}/borewells', function ($id) {
    require_user();
    return ['id' => insert('borewells', pick(input(), BOREWELL_FIELDS) + ['customer_id' => (int) $id])];
});
route('PUT', '/borewells/{id}', function ($id) {
    require_user();
    update('borewells', (int) $id, pick(input(), BOREWELL_FIELDS));
});
route('DELETE', '/borewells/{id}', function ($id) {
    require_user();
    q('DELETE FROM borewells WHERE id=?', [$id]);
});
