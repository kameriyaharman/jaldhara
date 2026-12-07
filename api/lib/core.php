<?php
// Core helpers: config, DB, JSON I/O, auth.
declare(strict_types=1);

const APP_VERSION = '1.0.0';

function cfg(string $key, $default = null) {
    static $c = null;
    if ($c === null) {
        $c = [];
        $file = __DIR__ . '/../config.php';
        if (is_file($file)) $c = require $file;
        // Environment variables (Railway / Docker) override the file.
        $env = [
            'db_host' => getenv('DB_HOST') ?: getenv('MYSQLHOST'),
            'db_port' => getenv('DB_PORT') ?: getenv('MYSQLPORT'),
            'db_name' => getenv('DB_NAME') ?: getenv('MYSQLDATABASE'),
            'db_user' => getenv('DB_USER') ?: getenv('MYSQLUSER'),
            'db_pass' => getenv('DB_PASS') ?: getenv('MYSQLPASSWORD'),
            'app_url' => getenv('APP_URL'),
            'upload_dir' => getenv('UPLOAD_DIR'),
            'admin_password' => getenv('ADMIN_PASSWORD'),
            'cron_key' => getenv('CRON_KEY'),
        ];
        foreach ($env as $k => $v) if ($v !== false && $v !== null && $v !== '') $c[$k] = $v;
    }
    return $c[$key] ?? $default;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        cfg('db_host', 'localhost'), cfg('db_port', '3306'), cfg('db_name', 'jaldhara'));
    $pdo = new PDO($dsn, cfg('db_user', 'root'), cfg('db_pass', ''), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+05:30'");
    return $pdo;
}

function q(string $sql, array $p = []): PDOStatement {
    $st = db()->prepare($sql);
    $st->execute($p);
    return $st;
}
function rows(string $sql, array $p = []): array { return q($sql, $p)->fetchAll(); }
function row(string $sql, array $p = []): ?array { $r = q($sql, $p)->fetch(); return $r ?: null; }
function val(string $sql, array $p = []) { $r = q($sql, $p)->fetchColumn(); return $r === false ? null : $r; }

/** Insert an associative array, return new id. */
function insert(string $table, array $data): int {
    $cols = array_keys($data);
    $sql = "INSERT INTO `$table` (`" . implode('`,`', $cols) . "`) VALUES (" . implode(',', array_fill(0, count($cols), '?')) . ")";
    q($sql, array_values($data));
    return (int) db()->lastInsertId();
}
function update(string $table, int $id, array $data): void {
    if (!$data) return;
    $set = implode(',', array_map(fn($c) => "`$c`=?", array_keys($data)));
    q("UPDATE `$table` SET $set WHERE id=?", [...array_values($data), $id]);
}

/** Keep only allowed keys; empty strings become NULL. */
function pick(array $src, array $keys): array {
    $out = [];
    foreach ($keys as $k) {
        if (array_key_exists($k, $src)) {
            $v = $src[$k];
            if (is_string($v)) $v = trim($v);
            $out[$k] = ($v === '' ? null : $v);
        }
    }
    return $out;
}

function json_out($data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $msg, int $code = 400): never { json_out(['error' => $msg], $code); }

function input(): array {
    static $in = null;
    if ($in !== null) return $in;
    $raw = file_get_contents('php://input');
    $in = $raw ? (json_decode($raw, true) ?: []) : [];
    if (!$in && $_POST) $in = $_POST;
    return $in;
}
function req(string $k) { $v = input()[$k] ?? null; if ($v === null || $v === '') fail("$k is required"); return $v; }
function qs(string $k, $d = null) { return isset($_GET[$k]) && $_GET[$k] !== '' ? $_GET[$k] : $d; }

function token(int $len = 16): string { return substr(bin2hex(random_bytes($len)), 0, $len); }

function auth_header(): ?string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? $_SERVER['HTTP_X_AUTH_TOKEN'] ?? null;
    if (!$h && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0 || strcasecmp($k, 'X-Auth-Token') === 0) $h = $v;
    }
    if (!$h) $h = $_GET['token'] ?? null; // used for CSV downloads
    if (!$h) return null;
    return preg_replace('/^Bearer\s+/i', '', trim($h));
}

function current_user(): ?array {
    static $u = false;
    if ($u !== false) return $u;
    $t = auth_header();
    $u = $t ? row("SELECT u.id,u.name,u.username,u.role FROM api_tokens t JOIN users u ON u.id=t.user_id WHERE t.token=? AND t.expires_at>NOW() AND u.active=1", [hash('sha256', $t)]) : null;
    return $u;
}
function require_user(): array { $u = current_user(); if (!$u) fail('Login required', 401); return $u; }
function require_admin(): array { $u = require_user(); if ($u['role'] !== 'admin') fail('Admin only', 403); return $u; }

/** Next document number like JB/S/0413 based on the highest existing number with that prefix. */
function next_no(string $table, string $col, string $prefix, int $pad = 4): string {
    $max = 0;
    foreach (rows("SELECT `$col` c FROM `$table` WHERE `$col` LIKE ?", [$prefix . '%']) as $r) {
        $n = (int) preg_replace('/\D/', '', substr($r['c'], strlen($prefix)));
        if ($n > $max) $max = $n;
    }
    return $prefix . str_pad((string) ($max + 1), $pad, '0', STR_PAD_LEFT);
}

function upload_dir(): string {
    $d = cfg('upload_dir') ?: (__DIR__ . '/../../uploads');
    if (!is_dir($d)) @mkdir($d, 0775, true);
    return rtrim($d, '/');
}

function base_url(): string {
    if (cfg('app_url')) return rtrim(cfg('app_url'), '/');
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
    // App root = folder above /api
    $script = $_SERVER['SCRIPT_NAME'] ?? '/api/index.php';
    $root = preg_replace('#/api/[^/]*$#', '', $script);
    return ($https ? 'https' : 'http') . '://' . $host . $root;
}

function money(float $n): string {
    // Indian grouping: 1,18,500
    $neg = $n < 0; $n = abs(round($n));
    $s = (string) (int) $n;
    if (strlen($s) > 3) {
        $last3 = substr($s, -3); $rest = substr($s, 0, -3);
        $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);
        $s = $rest . ',' . $last3;
    }
    return ($neg ? '-' : '') . '₹' . $s;
}
