<?php
declare(strict_types=1);

const ITEM_FIELDS = ['name', 'unit', 'hsn', 'gst_rate', 'is_service', 'stock', 'min_stock', 'buy_rate', 'sell_rate', 'active'];

route('GET', '/items', function () {
    require_user();
    $w = ['active=1']; $p = [];
    if ($s = qs('search')) { $w[] = 'name LIKE ?'; $p[] = "%$s%"; }
    if (qs('low')) $w[] = 'is_service=0 AND stock <= min_stock';
    $list = rows('SELECT *, (is_service=0 AND stock <= min_stock) low FROM items WHERE ' . implode(' AND ', $w) . ' ORDER BY name', $p);
    return ['rows' => $list, 'low' => (int) val('SELECT COUNT(*) FROM items WHERE active=1 AND is_service=0 AND stock <= min_stock'),
        'value' => (float) val('SELECT COALESCE(SUM(stock*buy_rate),0) FROM items WHERE active=1 AND is_service=0')];
});
route('POST', '/items', function () {
    require_user();
    $d = pick(input(), ITEM_FIELDS);
    if (empty($d['name'])) fail('Item ka naam zaroori hai');
    return ['id' => insert('items', $d)];
});
route('PUT', '/items/{id}', function ($id) { require_user(); update('items', (int) $id, pick(input(), ITEM_FIELDS)); });
route('DELETE', '/items/{id}', function ($id) { require_user(); q('UPDATE items SET active=0 WHERE id=?', [$id]); });

/** Manual stock adjustment (damage, opening stock, count correction). */
route('POST', '/items/{id}/adjust', function ($id) {
    require_user();
    q('UPDATE items SET stock = stock + ? WHERE id=?', [(float) req('qty'), $id]);
    return row('SELECT * FROM items WHERE id=?', [$id]);
});

// ---- Suppliers ----
route('GET', '/suppliers', function () {
    require_user();
    return rows("SELECT s.*, COALESCE((SELECT SUM(total-paid) FROM purchases WHERE supplier_id=s.id),0) balance FROM suppliers s ORDER BY name");
});
route('POST', '/suppliers', function () {
    require_user();
    $d = pick(input(), ['name', 'mobile', 'gstin', 'address']);
    if (empty($d['name'])) fail('Supplier ka naam zaroori hai');
    return ['id' => insert('suppliers', $d)];
});
route('PUT', '/suppliers/{id}', function ($id) { require_user(); update('suppliers', (int) $id, pick(input(), ['name', 'mobile', 'gstin', 'address'])); });
