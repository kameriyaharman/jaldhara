<?php
// Jaldhara CRM API — single entry point. All requests to /api/* are rewritten here by .htaccess.
declare(strict_types=1);

require __DIR__ . '/lib/core.php';
require __DIR__ . '/lib/settings.php';
require __DIR__ . '/lib/business.php';

date_default_timezone_set('Asia/Kolkata');
ini_set('display_errors', getenv('APP_DEBUG') ? '1' : '0');
header('X-Content-Type-Options: nosniff');

$ROUTES = [];
function route(string $method, string $pattern, callable $fn): void {
    global $ROUTES;
    $re = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern) . '$#';
    $ROUTES[] = [$method, $re, $fn];
}

foreach (glob(__DIR__ . '/routes/*.php') as $f) require $f;

// Work out the path after /api
$path = $_GET['r'] ?? null;
if ($path === null) {
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $pos = strpos($uri, '/api/');
    $path = $pos === false ? '/' : substr($uri, $pos + 4);
    $path = preg_replace('#^/index\.php#', '', $path);
}
$path = '/' . trim((string) $path, '/');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }

try {
    ensure_installed();
    foreach ($ROUTES as [$m, $re, $fn]) {
        if ($m === $method && preg_match($re, $path, $mm)) {
            $params = array_filter($mm, 'is_string', ARRAY_FILTER_USE_KEY);
            $res = $fn(...array_values($params));
            json_out($res ?? ['ok' => true]);
        }
    }
    fail('Not found: ' . $method . ' ' . $path, 404);
} catch (PDOException $e) {
    error_log('[jaldhara] ' . $e->getMessage());
    $msg = str_contains($e->getMessage(), 'Integrity constraint') ? 'Ye record dusre data se juda hai, isliye nahi badla ja sakta.' : 'Database error';
    if (getenv('APP_DEBUG')) $msg .= ': ' . $e->getMessage();
    fail($msg, 500);
}
