<?php
// Copy this file to config.php and fill in your hosting's MySQL details.
// (On Railway / Docker you can use environment variables instead: DB_HOST, DB_NAME, DB_USER, DB_PASS.)
return [
    'db_host' => 'localhost',
    'db_port' => '3306',
    'db_name' => 'jaldhara_crm',
    'db_user' => 'jaldhara_user',
    'db_pass' => 'change-me',
    // Public address of the CRM, used in WhatsApp links and certificate QR codes.
    'app_url' => 'https://crm.jaldharaborewells.in',
    // Password for the first "admin" login (only used when the database is empty).
    'admin_password' => 'admin123',
    // Secret for calling cron over HTTP: https://your-site/api/cron.php?key=...
    'cron_key' => 'change-this-secret',
    // Optional: where uploaded videos/photos are stored (default: ../uploads next to api/)
    // 'upload_dir' => '/home/USER/jaldhara-uploads',
    // Optional: Claude API key for 'Bill scan' (photo → entry). Get it from console.anthropic.com
    // 'anthropic_api_key' => 'sk-ant-...',
];
