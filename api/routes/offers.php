<?php
declare(strict_types=1);

const OFFER_GROUPS = [
    'farmers' => '🎯 Farmers — by village',
    'pump_old' => '🎯 Pump older than 3 years (service due)',
    'no_pump' => '🎯 Borewell but no pump bought',
    'institution' => '🎯 Panchayat / school / institution',
    'inactive' => '🎯 No work in last 12 months',
    'all' => '🎯 Birthday / festival greetings (all)',
];

/** SQL WHERE for an offer group + optional village/type filters. */
function offer_where(string $group, array $f): array {
    $w = ["c.mobile IS NOT NULL AND c.mobile <> ''"]; $p = [];
    switch ($group) {
        case 'farmers': $w[] = "c.type='Farmer'"; break;
        case 'pump_old': $w[] = "EXISTS (SELECT 1 FROM borewells b WHERE b.customer_id=c.id AND (b.pump_hp IS NOT NULL OR b.pump_details IS NOT NULL) AND COALESCE(b.pump_installed_on, b.drilled_on, DATE(b.created_at)) <= DATE_SUB(CURDATE(), INTERVAL 3 YEAR))"; break;
        case 'no_pump': $w[] = "EXISTS (SELECT 1 FROM borewells b WHERE b.customer_id=c.id) AND NOT EXISTS (SELECT 1 FROM borewells b WHERE b.customer_id=c.id AND (b.pump_hp IS NOT NULL OR b.pump_details IS NOT NULL))"; break;
        case 'institution': $w[] = "c.type IN ('Panchayat','School','Institution')"; break;
        case 'inactive': $w[] = "NOT EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.sale_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH))"; break;
    }
    if (!empty($f['villages'])) { $w[] = 'c.village IN (' . implode(',', array_fill(0, count($f['villages']), '?')) . ')'; array_push($p, ...$f['villages']); }
    if (!empty($f['types'])) { $w[] = 'c.type IN (' . implode(',', array_fill(0, count($f['types']), '?')) . ')'; array_push($p, ...$f['types']); }
    return [implode(' AND ', $w), $p];
}

route('GET', '/offers/groups', function () {
    require_user();
    $out = [];
    foreach (OFFER_GROUPS as $k => $label) { [$w, $p] = offer_where($k, []); $out[] = ['key' => $k, 'label' => $label, 'count' => (int) val("SELECT COUNT(*) FROM customers c WHERE $w", $p)]; }
    return $out;
});

route('POST', '/offers/preview', function () {
    require_user();
    [$w, $p] = offer_where((string) (input()['group_key'] ?? 'all'), input()['filters'] ?? []);
    return ['count' => (int) val("SELECT COUNT(*) FROM customers c WHERE $w", $p), 'sample' => rows("SELECT id,name,village,mobile FROM customers c WHERE $w ORDER BY name LIMIT 8", $p)];
});

route('GET', '/offers', function () {
    require_user();
    return rows("SELECT o.*,
        (SELECT COUNT(*) FROM offer_recipients r WHERE r.offer_id=o.id AND r.status<>'pending') sent,
        (SELECT COUNT(*) FROM offer_recipients r WHERE r.offer_id=o.id AND r.status IN ('delivered','replied','enquiry')) delivered,
        (SELECT COUNT(*) FROM offer_recipients r WHERE r.offer_id=o.id AND r.status IN ('replied','enquiry')) replies,
        (SELECT COUNT(*) FROM offer_recipients r WHERE r.offer_id=o.id AND r.status='enquiry') enquiries,
        (SELECT COALESCE(SUM(total),0) FROM sales s WHERE s.offer_id=o.id AND s.doc_type='invoice' AND s.status<>'cancelled') sales
        FROM offers o ORDER BY o.id DESC");
});

route('POST', '/offers', function () {
    require_user();
    $in = input();
    $group = (string) ($in['group_key'] ?? 'all');
    $filters = $in['filters'] ?? [];
    [$w, $p] = offer_where($group, $filters);
    $ids = array_column(rows("SELECT c.id FROM customers c WHERE $w", $p), 'id');
    if (!$ids) fail('Is group me koi customer (mobile ke saath) nahi hai');
    db()->beginTransaction();
    $id = insert('offers', ['title' => req('title'), 'message' => req('message'), 'valid_till' => ($in['valid_till'] ?? null) ?: null, 'channel' => $in['channel'] ?? 'WhatsApp',
        'group_key' => $group, 'filters' => json_encode($filters, JSON_UNESCAPED_UNICODE), 'recipients' => count($ids), 'scheduled_at' => ($in['scheduled_at'] ?? null) ?: null]);
    $st = db()->prepare('INSERT INTO offer_recipients (offer_id, customer_id) VALUES (?,?)');
    foreach ($ids as $cid) $st->execute([$id, $cid]);
    db()->commit();
    // If WhatsApp API is configured and it's not scheduled, send now.
    $sentApi = 0;
    if (empty($in['scheduled_at']) && setting('wa_api_token')) $sentApi = send_offer_batch($id, 200);
    return ['id' => $id, 'recipients' => count($ids), 'sent_by_api' => $sentApi];
});

/** Sends pending recipients via API (used by create + cron). Returns count sent. */
function send_offer_batch(int $offerId, int $limit): int {
    $o = row('SELECT * FROM offers WHERE id=?', [$offerId]);
    if (!$o) return 0;
    $n = 0;
    foreach (rows("SELECT r.id, c.name, c.mobile FROM offer_recipients r JOIN customers c ON c.id=r.customer_id WHERE r.offer_id=? AND r.status='pending' LIMIT $limit", [$offerId]) as $r) {
        $text = str_replace('{name}', explode(' ', $r['name'])[0], $o['message']);
        if (!wa_api_send((string) $r['mobile'], $text)) break;
        q("UPDATE offer_recipients SET status='sent', sent_at=NOW() WHERE id=?", [$r['id']]);
        $n++;
    }
    if ($n) q('UPDATE offers SET sent_at=COALESCE(sent_at,NOW()) WHERE id=?', [$offerId]);
    return $n;
}

route('GET', '/offers/{id}', function ($id) {
    require_user();
    $o = row('SELECT * FROM offers WHERE id=?', [$id]);
    if (!$o) fail('Offer nahi mila', 404);
    $list = rows('SELECT r.id, r.status, r.sent_at, c.id customer_id, c.name, c.mobile, c.village FROM offer_recipients r JOIN customers c ON c.id=r.customer_id WHERE r.offer_id=? ORDER BY c.village, c.name', [$id]);
    foreach ($list as &$r) {
        $text = str_replace('{name}', explode(' ', $r['name'])[0], $o['message']);
        $r['whatsapp'] = wa_link($r['mobile'], $text);
        $r['sms'] = sms_link($r['mobile'], $text);
    }
    $o['recipients_list'] = $list;
    return $o;
});

route('POST', '/offers/{id}/recipients/{rid}', function ($id, $rid) {
    require_user();
    $st = input()['status'] ?? 'sent';
    if (!in_array($st, ['pending', 'sent', 'delivered', 'replied', 'enquiry'], true)) fail('Galat status');
    if ($st === 'pending') {
        q('UPDATE offer_recipients SET status=?, sent_at=NULL WHERE id=? AND offer_id=?', [$st, $rid, $id]);
    } else {
        q('UPDATE offer_recipients SET status=?, sent_at=COALESCE(sent_at, NOW()) WHERE id=? AND offer_id=?', [$st, $rid, $id]);
        q('UPDATE offers SET sent_at=COALESCE(sent_at,NOW()) WHERE id=?', [$id]);
    }
});

route('DELETE', '/offers/{id}', function ($id) { require_admin(); q('DELETE FROM offers WHERE id=?', [$id]); });
