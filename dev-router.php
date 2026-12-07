<?php
// Local dev / quick test server:  php -S 127.0.0.1:8080 dev-router.php
// Serves /api/* through api/index.php and the built React app (frontend/dist) for everything else.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (str_starts_with($path, '/api/')) {
    $_SERVER['SCRIPT_NAME'] = '/api/index.php';
    require __DIR__ . '/api/index.php';
    return true;
}
$file = __DIR__ . '/frontend/dist' . $path;
if ($path !== '/' && is_file($file)) {
    $types = ['js' => 'application/javascript', 'css' => 'text/css', 'svg' => 'image/svg+xml', 'webmanifest' => 'application/manifest+json'];
    $ext = pathinfo($file, PATHINFO_EXTENSION);
    if (isset($types[$ext])) header('Content-Type: ' . $types[$ext]);
    readfile($file);
    return true;
}
readfile(__DIR__ . '/frontend/dist/index.html');
return true;
