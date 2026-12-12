<?php
declare(strict_types=1);

route('GET', '/settings', function () { require_user(); return all_settings(); });

route('PUT', '/settings', function () {
    require_admin();
    $allowed = array_keys(default_settings());
    foreach (input() as $k => $v) {
        if (!in_array($k, $allowed, true)) continue;
        if ($k === 'wa_api_token' && $v === '••••••') continue; // unchanged secret
        if (is_array($v)) $v = json_encode($v, JSON_UNESCAPED_UNICODE);
        q('REPLACE INTO settings (k,v) VALUES (?,?)', [$k, (string) $v]);
    }
    return all_settings();
});

// ---- Chunked uploads (videos up to 200 MB work on shared hosting with small upload limits) ----
const MAX_UPLOAD = 210 * 1024 * 1024;
const ALLOWED_EXT = ['mp4', 'mov', 'm4v', '3gp', 'webm', 'mkv', 'jpg', 'jpeg', 'png', 'webp', 'pdf'];

route('POST', '/uploads', function () {
    require_user();
    $name = basename((string) req('name'));
    $size = (int) req('size');
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!in_array($ext, ALLOWED_EXT, true)) fail('Ye file type allowed nahi hai');
    if ($size <= 0 || $size > MAX_UPLOAD) fail('File 200 MB se badi hai');
    $t = token(24);
    $rel = date('Y/m') . "/$t.$ext";
    @mkdir(upload_dir() . '/' . date('Y/m'), 0775, true);
    insert('uploads', ['token' => $t, 'original_name' => $name, 'path' => $rel, 'size' => $size, 'mime' => (string) (input()['mime'] ?? '')]);
    return ['token' => $t, 'chunk_size' => 4 * 1024 * 1024];
});

route('POST', '/uploads/{t}/chunk', function ($t) {
    require_user();
    $u = row('SELECT * FROM uploads WHERE token=? AND complete=0', [$t]);
    if (!$u) fail('Upload nahi mila', 404);
    $file = upload_dir() . '/' . $u['path'];
    $offset = (int) qs('offset', 0);
    $cur = is_file($file) ? filesize($file) : 0;
    if ($offset !== $cur) json_out(['error' => 'offset mismatch', 'offset' => $cur], 409);
    $data = file_get_contents('php://input');
    if ($cur + strlen($data) > $u['size']) fail('Zyada data aaya');
    file_put_contents($file, $data, FILE_APPEND | LOCK_EX);
    clearstatcache();
    $now = filesize($file);
    if ($now >= (int) $u['size']) q('UPDATE uploads SET complete=1 WHERE id=?', [$u['id']]);
    return ['offset' => $now, 'complete' => $now >= (int) $u['size'], 'url' => $now >= (int) $u['size'] ? 'files/' . $t : null];
});

// Public: stream a file (supports Range so videos can seek on phones). Token is unguessable.
route('GET', '/files/{t}', function ($t) {
    $u = row('SELECT * FROM uploads WHERE token=? AND complete=1', [$t]);
    $file = $u ? upload_dir() . '/' . $u['path'] : null;
    if (!$file || !is_file($file)) fail('File nahi mili', 404);
    $size = filesize($file);
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    $types = ['mp4' => 'video/mp4', 'm4v' => 'video/mp4', 'mov' => 'video/quicktime', '3gp' => 'video/3gpp', 'webm' => 'video/webm', 'mkv' => 'video/x-matroska',
        'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'pdf' => 'application/pdf'];
    header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
    header('Accept-Ranges: bytes');
    header('Cache-Control: private, max-age=86400');
    $start = 0; $end = $size - 1;
    if (isset($_SERVER['HTTP_RANGE']) && preg_match('/bytes=(\d*)-(\d*)/', $_SERVER['HTTP_RANGE'], $m)) {
        if ($m[1] !== '') $start = (int) $m[1];
        if ($m[2] !== '') $end = min((int) $m[2], $size - 1);
        if ($m[1] === '' && $m[2] !== '') { $start = max(0, $size - (int) $m[2]); $end = $size - 1; }
        if ($start > $end) { http_response_code(416); exit; }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    header('Content-Length: ' . ($end - $start + 1));
    $fp = fopen($file, 'rb');
    fseek($fp, $start);
    $left = $end - $start + 1;
    while ($left > 0 && !feof($fp)) { $chunk = fread($fp, min(1 << 16, $left)); echo $chunk; $left -= strlen($chunk); flush(); }
    fclose($fp);
    exit;
});

// ---- Public pages (no login): certificate verify (QR) and bill payment ----
route('GET', '/public/cert/{t}', function ($t) {
    $c = row('SELECT * FROM certificates WHERE verify_token=?', [$t]);
    if (!$c) fail('Certificate nahi mila', 404);
    $c['strata'] = json_decode((string) $c['strata'], true) ?: [];
    unset($c['c_mobile']);
    return ['certificate' => $c, 'business' => public_business()];
});

route('GET', '/public/pay/{t}', function ($t) {
    $s = row('SELECT s.bill_no, s.sale_date, s.work, s.total, s.paid, (s.total-s.paid) balance, s.due_date, s.id, s.bill_type, c.name customer_name, c.village FROM sales s JOIN customers c ON c.id=s.customer_id WHERE s.pay_token=? AND s.status<>\'cancelled\'', [$t]);
    if (!$s) fail('Bill nahi mila', 404);
    $s['lines'] = rows('SELECT description, qty, unit, rate, amount FROM sale_items WHERE sale_id=?', [$s['id']]);
    unset($s['id']);
    return ['bill' => $s, 'business' => public_business()];
});

function public_business(): array {
    $s = all_settings();
    return array_intersect_key($s, array_flip(['business_name', 'business_name_hi', 'short_place', 'gstin', 'msme', 'address_hi', 'address_en', 'mobiles', 'tagline_hi',
        'note1_hi', 'note2_hi', 'slogan_hi', 'upi_id', 'upi_name', 'bank_details', 'letterhead_image', 'side_image_left', 'side_image_right', 'cert_print_mode', 'lh_meta_top', 'lh_no_left', 'lh_date_right', 'lh_content_top', 'lh_content_bottom', 'lh_qr_top', 'state', 'state_code', 'bill_terms']));
}
