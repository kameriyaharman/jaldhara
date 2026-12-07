<?php
declare(strict_types=1);

route('GET', '/health', fn() => ['ok' => true, 'version' => APP_VERSION]);

route('POST', '/auth/login', function () {
    $u = row('SELECT * FROM users WHERE username=? AND active=1', [trim((string) req('username'))]);
    if (!$u || !password_verify((string) req('password'), $u['password_hash'])) {
        usleep(400000);
        fail('Galat username ya password', 401);
    }
    $t = bin2hex(random_bytes(32));
    q('INSERT INTO api_tokens (token,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 30 DAY))', [hash('sha256', $t), $u['id']]);
    q('DELETE FROM api_tokens WHERE expires_at < NOW()');
    return ['token' => $t, 'user' => ['id' => $u['id'], 'name' => $u['name'], 'username' => $u['username'], 'role' => $u['role']]];
});

route('POST', '/auth/logout', function () {
    $t = auth_header();
    if ($t) q('DELETE FROM api_tokens WHERE token=?', [hash('sha256', $t)]);
});

route('GET', '/auth/me', fn() => ['user' => require_user()]);

route('POST', '/auth/password', function () {
    $u = require_user();
    $full = row('SELECT * FROM users WHERE id=?', [$u['id']]);
    if (!password_verify((string) req('current'), $full['password_hash'])) fail('Purana password galat hai');
    $new = (string) req('new');
    if (strlen($new) < 6) fail('Password kam se kam 6 akshar ka ho');
    q('UPDATE users SET password_hash=? WHERE id=?', [password_hash($new, PASSWORD_DEFAULT), $u['id']]);
});

// ---- Users (admin) ----
route('GET', '/users', function () { require_admin(); return rows('SELECT id,name,username,role,active,created_at FROM users ORDER BY id'); });
route('POST', '/users', function () {
    require_admin();
    $pw = (string) req('password');
    if (strlen($pw) < 6) fail('Password kam se kam 6 akshar ka ho');
    if (val('SELECT id FROM users WHERE username=?', [req('username')])) fail('Ye username pehle se hai');
    return ['id' => insert('users', ['name' => req('name'), 'username' => trim((string) req('username')), 'role' => input()['role'] === 'admin' ? 'admin' : 'staff', 'password_hash' => password_hash($pw, PASSWORD_DEFAULT)])];
});
route('PUT', '/users/{id}', function ($id) {
    $me = require_admin();
    $in = input();
    $d = pick($in, ['name', 'role', 'active']);
    if ((int) $id === (int) $me['id']) { unset($d['role'], $d['active']); }
    if (!empty($in['password'])) {
        if (strlen($in['password']) < 6) fail('Password kam se kam 6 akshar ka ho');
        $d['password_hash'] = password_hash($in['password'], PASSWORD_DEFAULT);
        q('DELETE FROM api_tokens WHERE user_id=?', [$id]);
    }
    update('users', (int) $id, $d);
});
