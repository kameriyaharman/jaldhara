<?php
// Settings (key/value) with defaults taken from the client's design.
declare(strict_types=1);

function default_settings(): array {
    return [
        'business_name' => 'Jaldhara Borewells & Pump',
        'business_name_hi' => 'जलधारा बोरवेल्स & पम्प',
        'short_place' => 'अं. चौकी',
        'gstin' => '22CVRPK2600L2ZJ',
        'msme' => 'UDYAM-CG-31-0000790',
        'address_hi' => 'शिवनाथ हॉस्पिटल के बाजू में पंजाब नेशनल बैंक के सामने, मेन रोड, अं. चौकी',
        'address_en' => 'Near Shivnath Hospital, opp. Punjab National Bank, Main Road, Ambagarh Chowki',
        'mobiles' => '8770179303, 9589015378',
        'tagline_hi' => 'घर, खेत, प्लॉट आदि में 5, 6 एवं 7 इंची बोर हाईकम्प्रेशर मशीन द्वारा खनन कार्य किया जाता है।',
        'note1_hi' => 'टीप- अनुभवी पानी चेकर द्वारा पानी जाँच की सुविधा।',
        'note2_hi' => 'ट्यूबवेल मशीन से सम्बंधित सभी प्रकार के सामान उपलब्ध है।',
        'slogan_hi' => 'पानी नहीं बचाओगे तो, प्यास कैसे बुझाओगे',
        'state' => 'छत्तीसगढ़',
        'state_code' => '22',
        'upi_id' => '',
        'upi_name' => 'Jaldhara Borewells',
        'bank_details' => '',
        'bill_terms' => 'Pump warranty 1 year · cable as per company',
        'letterhead_image' => '',
        // Certificate on pre-printed letterhead paper (F4): positions in mm from the top / bottom of the sheet
        'cert_print_mode' => 'letterhead',
        'lh_meta_top' => '69',
        'lh_no_left' => '22',
        'lh_date_right' => '3',
        'lh_content_top' => '76',
        'lh_content_bottom' => '64',
        'lh_qr_top' => '266',
        'side_image_left' => '',
        'side_image_right' => '',
        'prefix_sale' => 'JB/S/',
        'prefix_estimate' => 'JB/E/',
        'prefix_job' => 'JB-',
        'prefix_cert' => 'JDB-',
        'masters' => json_encode([
            'machine_capacity' => ['1200-330', '1100-200', '600-200'],
            'borewell_size' => ['4.5"', '5"', '6"', '6.5"', '7"'],
            'submersible_setup' => ['V4', 'V5', 'V6'],
            'strata' => ['मिट्टी', 'पीली मिट्टी', 'रेती', 'बोल्डर', 'कड़ा पत्थर'],
            'customer_type' => ['Farmer', 'House owner', 'Panchayat', 'School', 'Institution', 'Business'],
            'caste' => ['सामान्य', 'अन्य पिछड़ा वर्ग', 'अनुसूचित जाति', 'अनुसूचित जनजाति'],
            'state' => ['छत्तीसगढ़', 'महाराष्ट्र', 'मध्य प्रदेश', 'ओडिशा'],
            'district' => ['मोहला-मानपुर-अं. चौकी', 'राजनांदगांव', 'बालोद', 'कांकेर', 'दुर्ग', 'कबीरधाम', 'खैरागढ़-छुईखदान-गंडई'],
            'block' => ['अं. चौकी', 'मोहला', 'मानपुर', 'राजनांदगांव', 'डोंगरगांव', 'छुरिया', 'डोंगरगढ़'],
            'casing_type' => ['PVC', 'MS', 'GI'],
            'pay_mode' => ['Cash', 'UPI', 'Bank', 'Cheque'],
        ], JSON_UNESCAPED_UNICODE),
        // Drilling rate per foot, slab-wise, per bore size: [from, to, rate]
        'drilling_slabs' => json_encode([
            '4.5"' => [[0, 200, 80], [200, 300, 95], [300, 1000, 115]],
            '5"' => [[0, 200, 85], [200, 300, 100], [300, 1000, 120]],
            '6"' => [[0, 200, 90], [200, 300, 105], [300, 1000, 125]],
            '6.5"' => [[0, 200, 95], [200, 300, 110], [300, 1000, 130]],
            '7"' => [[0, 200, 105], [200, 300, 120], [300, 1000, 140]],
        ], JSON_UNESCAPED_UNICODE),
        'drilling_hsn' => '998719',
        'drilling_gst' => '18',
        'reminder_template' => "🙏 नमस्ते {name} जी\n\n{business} से। आपके बिल {bill_no} ({work}) का बकाया {balance} है।\n\nUPI से भुगतान करें 👉 {link}\n\nधन्यवाद।",
        'certificate_template' => "🙏 नमस्ते {name} जी\n\n{business} की ओर से आपका जल क्षमता प्रमाण पत्र ({cert_no}) — {link}\n\nधन्यवाद।",
        'bill_template' => "🙏 नमस्ते {name} जी\n\n{business} — आपका बिल {bill_no}, कुल {total}, बकाया {balance}।\nबिल देखें / भुगतान करें 👉 {link}\n\nधन्यवाद।",
        'reminder_rules' => json_encode([
            'on_due' => true,
            'every_7' => true,
            'owner_30' => true,
            'harvest' => true,
            'harvest_months' => [3, 10],
        ]),
        // Optional WhatsApp Cloud API (Meta) for automatic sending from cron.php
        'wa_api_token' => '',
        'wa_phone_id' => '',
        'wa_template' => '',
        'sms_api_url' => '',
    ];
}

function setting(string $k) {
    static $cache = null;
    if ($cache === null) {
        $cache = default_settings();
        try { foreach (rows('SELECT k,v FROM settings') as $r) $cache[$r['k']] = $r['v']; } catch (Throwable $e) {}
    }
    return $cache[$k] ?? null;
}
function setting_json(string $k): array { return json_decode((string) setting($k), true) ?: []; }

function all_settings(bool $includeSecrets = false): array {
    $s = default_settings();
    foreach (rows('SELECT k,v FROM settings') as $r) $s[$r['k']] = $r['v'];
    foreach (['masters', 'drilling_slabs', 'reminder_rules'] as $j) $s[$j] = json_decode((string) $s[$j], true) ?: [];
    if (!$includeSecrets) { $s['wa_api_token'] = $s['wa_api_token'] ? '••••••' : ''; }
    return $s;
}

/** Small column additions for databases created by an older version. */
function migrate_schema(): void {
    $v = (int) (val("SELECT v FROM settings WHERE k='schema_v'") ?: 1);
    if ($v >= 2) return;
    foreach (['dealer_name', 'operator_name'] as $c) {
        try { db()->exec("ALTER TABLE certificates ADD COLUMN $c VARCHAR(150) NULL"); } catch (Throwable $e) {} // already there
    }
    q("REPLACE INTO settings (k,v) VALUES ('schema_v','2')");
}

/** Create tables + first admin if the database is empty. Safe to call on every request. */
function ensure_installed(): void {
    try { val('SELECT 1 FROM users LIMIT 1'); migrate_schema(); return; } catch (Throwable $e) {}
    $sql = file_get_contents(__DIR__ . '/../schema.sql');
    foreach (array_filter(array_map('trim', preg_split('/;\s*\n/', preg_replace('/^--.*$/m', '', $sql)))) as $stmt) db()->exec($stmt);
    $pass = cfg('admin_password', 'admin123');
    insert('users', ['name' => 'Admin', 'username' => 'admin', 'password_hash' => password_hash($pass, PASSWORD_DEFAULT), 'role' => 'admin']);
}
