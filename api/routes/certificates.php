<?php
declare(strict_types=1);

const CERT_FIELDS = ['customer_id', 'borewell_id', 'sale_id', 'cert_date', 'status', 'c_name', 'c_father', 'c_caste', 'c_mobile', 'c_village', 'c_block', 'c_district', 'c_state',
    'permit_no', 'khasra_no', 'total_depth', 'casing', 'rig_hours', 'dev_hours', 'static_level', 'water_flow', 'water_quality', 'machine_capacity', 'borewell_size',
    'submersible_setup', 'pump_details', 'dealer_name', 'operator_name', 'lat', 'lng', 'remarks', 'drilling_video', 'pump_video'];

function load_cert(int $id): array {
    $c = row('SELECT ct.*, s.job_no, s.bill_no FROM certificates ct LEFT JOIN sales s ON s.id=ct.sale_id WHERE ct.id=?', [$id]);
    if (!$c) fail('Certificate nahi mila', 404);
    $c['strata'] = json_decode((string) $c['strata'], true) ?: [];
    $c['verify_url'] = base_url() . '/v/' . $c['verify_token'];
    return $c;
}

/** Push certificate facts back onto the borewell + customer records so the profile stays current. */
function sync_cert_to_records(array $d, int $customerId, ?int $borewellId): ?int {
    q('UPDATE customers SET father_name=COALESCE(?,father_name), caste=COALESCE(?,caste), block=COALESCE(?,block), district=COALESCE(?,district), state=COALESCE(?,state), village=COALESCE(village,?) WHERE id=?',
        [$d['c_father'] ?? null, $d['c_caste'] ?? null, $d['c_block'] ?? null, $d['c_district'] ?? null, $d['c_state'] ?? null, $d['c_village'] ?? null, $customerId]);
    $b = array_filter([
        'depth_ft' => $d['total_depth'] ?? null, 'size' => $d['borewell_size'] ?? null, 'water_flow' => $d['water_flow'] ?? null,
        'static_level_ft' => isset($d['static_level']) ? ((int) $d['static_level'] ?: null) : null,
        'lat' => $d['lat'] ?? null, 'lng' => $d['lng'] ?? null, 'pump_details' => $d['pump_details'] ?? null,
        'casing_ft' => isset($d['casing']) ? ((int) $d['casing'] ?: null) : null,
    ], fn($v) => $v !== null && $v !== '');
    if ($borewellId) { update('borewells', $borewellId, $b); return $borewellId; }
    if ($b) return insert('borewells', $b + ['customer_id' => $customerId, 'drilled_on' => $d['cert_date'] ?? date('Y-m-d')]);
    return null;
}

route('GET', '/certificates', function () {
    require_user();
    $w = ['1=1']; $p = [];
    if ($s = qs('search')) { $w[] = '(ct.cert_no LIKE ? OR ct.c_name LIKE ? OR ct.c_village LIKE ? OR ct.c_mobile LIKE ?)'; array_push($p, "%$s%", "%$s%", "%$s%", "%$s%"); }
    $per = min(500, max(5, (int) qs('per', 10))); $page = max(1, (int) qs('page', 1));
    $where = implode(' AND ', $w);
    return [
        'rows' => rows("SELECT ct.id, ct.cert_no, ct.cert_date, ct.c_name, ct.c_village, ct.total_depth, ct.sent_via, ct.status, ct.customer_id FROM certificates ct WHERE $where ORDER BY ct.id DESC LIMIT $per OFFSET " . (($page - 1) * $per), $p),
        'total' => (int) val("SELECT COUNT(*) FROM certificates ct WHERE $where", $p), 'page' => $page, 'per' => $per,
        'issued' => (int) val("SELECT COUNT(*) FROM certificates WHERE status='done'"),
        'pending' => pending_tests(),
    ];
});

/** Jobs with a drilled borewell but no certificate yet. */
function pending_tests(): array {
    return rows("SELECT s.id sale_id, s.job_no, s.sale_date, c.id customer_id, c.name, c.village, b.id borewell_id, b.depth_ft, b.size
        FROM sales s JOIN customers c ON c.id=s.customer_id JOIN borewells b ON b.id=s.borewell_id
        WHERE s.doc_type='invoice' AND s.status<>'cancelled' AND b.depth_ft IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM certificates ct WHERE ct.sale_id=s.id OR ct.borewell_id=b.id)
        ORDER BY s.sale_date DESC LIMIT 50");
}

/** Pre-filled values for a new certificate from a job or a customer. */
route('GET', '/certificates/prefill', function () {
    require_user();
    $d = ['cert_no' => next_no('certificates', 'cert_no', setting('prefix_cert'), 2), 'cert_date' => date('Y-m-d'), 'c_state' => setting('state')];
    $sale = qs('sale_id') ? row('SELECT * FROM sales WHERE id=?', [qs('sale_id')]) : null;
    $cid = $sale['customer_id'] ?? qs('customer_id');
    if ($cid && ($c = row('SELECT * FROM customers WHERE id=?', [$cid]))) {
        $d += ['customer_id' => $c['id'], 'c_name' => $c['name'], 'c_father' => $c['father_name'], 'c_caste' => $c['caste'], 'c_mobile' => $c['mobile'],
            'c_village' => $c['village'], 'c_block' => $c['block'], 'c_district' => $c['district']];
        if ($c['state']) $d['c_state'] = $c['state'];
    }
    if ($sale) { $d['sale_id'] = $sale['id']; $d['job_no'] = $sale['job_no']; }
    $bid = $sale['borewell_id'] ?? qs('borewell_id');
    if ($bid && ($b = row('SELECT * FROM borewells WHERE id=?', [$bid]))) {
        $d += ['borewell_id' => $b['id'], 'total_depth' => $b['depth_ft'], 'borewell_size' => $b['size'], 'water_flow' => $b['water_flow'],
            'static_level' => $b['static_level_ft'], 'lat' => $b['lat'], 'lng' => $b['lng'], 'pump_details' => $b['pump_details'] ?: ($b['pump_hp'] ? $b['pump_hp'] . ' HP' : null),
            'casing' => $b['casing_ft'] ? $b['casing_ft'] . ' फीट' . ($b['casing_type'] ? ' · ' . $b['casing_type'] : '') : null];
    }
    return $d;
});

// Earlier dealer / operator names, for quick pick in the form.
route('GET', '/certificates/people', function () {
    require_user();
    return [
        'dealers' => array_column(rows("SELECT DISTINCT dealer_name n FROM certificates WHERE dealer_name<>'' ORDER BY n LIMIT 200"), 'n'),
        'operators' => array_column(rows("SELECT DISTINCT operator_name n FROM certificates WHERE operator_name<>'' ORDER BY n LIMIT 200"), 'n'),
    ];
});

route('GET', '/certificates/{id}', fn($id) => (require_user()) ? load_cert((int) $id) : null);

route('POST', '/certificates', function () {
    require_user();
    $in = input();
    $d = pick($in, CERT_FIELDS);
    if (empty($d['customer_id'])) fail('Customer chunein');
    $d['cert_date'] = $d['cert_date'] ?? date('Y-m-d');
    $d['strata'] = json_encode(array_values(array_filter($in['strata'] ?? [], fn($r) => ($r['layer'] ?? '') !== '')), JSON_UNESCAPED_UNICODE);
    db()->beginTransaction();
    $d['borewell_id'] = sync_cert_to_records($d, (int) $d['customer_id'], !empty($d['borewell_id']) ? (int) $d['borewell_id'] : null);
    $d['cert_no'] = next_no('certificates', 'cert_no', setting('prefix_cert'), 2);
    $d['verify_token'] = token(16);
    $id = insert('certificates', $d);
    db()->commit();
    return load_cert($id);
});

route('PUT', '/certificates/{id}', function ($id) {
    require_user();
    $in = input();
    $old = row('SELECT * FROM certificates WHERE id=?', [$id]);
    if (!$old) fail('Certificate nahi mila', 404);
    $d = pick($in, CERT_FIELDS);
    $no = trim((string) ($in['cert_no'] ?? ''));
    if ($no !== '' && $no !== $old['cert_no']) {
        if (val('SELECT id FROM certificates WHERE cert_no=? AND id<>?', [$no, $id])) fail("Krmank $no pehle se kisi aur certificate me hai");
        $d['cert_no'] = $no;
    }
    if (isset($in['strata'])) $d['strata'] = json_encode(array_values(array_filter($in['strata'], fn($r) => ($r['layer'] ?? '') !== '')), JSON_UNESCAPED_UNICODE);
    db()->beginTransaction();
    $d['borewell_id'] = sync_cert_to_records($d + $old, (int) ($d['customer_id'] ?? $old['customer_id']), $old['borewell_id'] ? (int) $old['borewell_id'] : (!empty($d['borewell_id']) ? (int) $d['borewell_id'] : null));
    update('certificates', (int) $id, $d);
    db()->commit();
    return load_cert((int) $id);
});

route('DELETE', '/certificates/{id}', function ($id) { require_admin(); q('DELETE FROM certificates WHERE id=?', [$id]); });

route('POST', '/certificates/{id}/sent', function ($id) {
    require_user();
    q('UPDATE certificates SET sent_via=? WHERE id=?', [input()['via'] ?? 'WhatsApp', $id]);
});

route('GET', '/certificates/{id}/share', function ($id) {
    require_user();
    $c = load_cert((int) $id);
    $msg = fill_template((string) setting('certificate_template'), ['name' => explode(' ', trim((string) $c['c_name']))[0], 'business' => setting('business_name_hi'), 'cert_no' => $c['cert_no'], 'link' => $c['verify_url']]);
    return ['message' => $msg, 'whatsapp' => wa_link($c['c_mobile'], $msg), 'sms' => sms_link($c['c_mobile'], $msg)];
});
