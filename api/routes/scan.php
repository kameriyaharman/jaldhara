<?php
// Bill scan: photo of a (handwritten or printed) bill → filled purchase / sale entry.
// Uses Claude vision. Needs ANTHROPIC_API_KEY (env) or 'anthropic_api_key' in config.php,
// and the PHP SDK installed with `composer install` inside api/.

function scan_api_key(): string {
    return (string) (getenv('ANTHROPIC_API_KEY') ?: cfg('anthropic_api_key', ''));
}

/** Find an existing customer (sale) or supplier (purchase) by mobile, then by exact name. */
function scan_match(string $kind, string $name, string $mobile): ?array {
    $table = $kind === 'sale' ? 'customers' : 'suppliers';
    $mob = substr(preg_replace('~\D~', '', $mobile), -10);
    $name = trim($name);
    $m = null;
    if (strlen($mob) === 10) $m = row("SELECT id, name FROM $table WHERE RIGHT(REPLACE(mobile,' ',''),10)=? LIMIT 1", [$mob]);
    if (!$m && $name !== '') $m = row("SELECT id, name FROM $table WHERE LOWER(name)=LOWER(?) LIMIT 1", [$name]);
    return $m ?: null;
}

// Used by the free on-phone OCR scan: the phone reads the bill, the server only matches the party.
route('POST', '/scan/match', function () {
    require_user();
    $in = input();
    return ['match' => scan_match(($in['kind'] ?? '') === 'sale' ? 'sale' : 'purchase', (string) ($in['name'] ?? ''), (string) ($in['mobile'] ?? ''))];
});

route('GET', '/scan/status', function () {
    require_user();
    return ['enabled' => scan_api_key() !== '' && is_file(__DIR__ . '/../vendor/autoload.php')];
});

route('POST', '/scan/bill', function () {
    require_user();
    $key = scan_api_key();
    if ($key === '') fail('Bill scan chalu nahi hai — server par ANTHROPIC_API_KEY set karein', 400);
    $autoload = __DIR__ . '/../vendor/autoload.php';
    if (!is_file($autoload)) fail('Bill scan library install nahi hai (api/ me composer install chalayein)', 500);
    require_once $autoload;

    $kind = req('kind') === 'sale' ? 'sale' : 'purchase';
    $ref = (string) req('file');
    $tok = preg_replace('~^.*files/~', '', $ref);
    $u = row('SELECT * FROM uploads WHERE token=? AND complete=1', [$tok]);
    if (!$u) fail('Photo nahi mili, dobara upload karein');
    $path = upload_dir() . '/' . $u['path'];
    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
    $types = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'pdf' => 'application/pdf'];
    if (!isset($types[$ext]) || !is_file($path)) fail('Sirf photo (JPG/PNG) ya PDF scan ho sakta hai');
    if (filesize($path) > 4.5 * 1024 * 1024) fail('Photo bahut badi hai (4.5 MB se kam rakhein)');
    $data = base64_encode(file_get_contents($path));
    $block = $ext === 'pdf'
        ? ['type' => 'document', 'source' => ['type' => 'base64', 'mediaType' => 'application/pdf', 'data' => $data]]
        : ['type' => 'image', 'source' => ['type' => 'base64', 'mediaType' => $types[$ext], 'data' => $data]];

    // Item master so the model can map handwritten names to existing items.
    $items = rows('SELECT id, name, unit FROM items ORDER BY name LIMIT 400');
    $itemList = implode("\n", array_map(fn ($i) => "{$i['id']}: {$i['name']} ({$i['unit']})", $items)) ?: '(no items yet)';
    $who = $kind === 'sale' ? 'the customer (buyer) the bill is made out to' : 'the supplier / shop that issued this bill';

    $prompt = <<<TXT
This is a photo of a bill from a borewell drilling & submersible pump business in Chhattisgarh, India.
It may be handwritten (pen on a bill book, Hindi/English/Hinglish) or printed. Read it carefully and extract the entry.

- party_name / party_mobile / party_address: $who. Mobile = 10-digit Indian number if written, else "".
- bill_no: the bill / invoice number as written, else "".
- bill_date: as YYYY-MM-DD. Indian bills write dates as DD/MM/YY. Use "" if not readable.
- bill_type: "GST" if the bill shows GST/CGST/SGST/IGST or a GSTIN, else "NONGST".
- lines: one per item row. qty and rate as numbers (rate = per-unit price before GST). If only an amount is
  written, set qty 1 and rate = amount. unit like pc, ft, m, kg, set, nos. gst_rate in percent (0 if none shown).
  For borewell drilling rows written as feet × rate, qty = feet, unit = "ft".
  item_id: the id from the item list below if the row clearly is the same product, else null.
- paid_amount: amount marked as paid / advance / jama / naqad received, else 0.
- total: the grand total written on the bill, else 0.
- notes: anything else useful (e.g. "balance 5000 udhar", vehicle no.), short, else "".
Never invent rows that aren't on the bill. If a number is unclear, give your best reading.

Item list (id: name (unit)):
$itemList
TXT;

    $num = ['type' => 'number'];
    $schema = [
        'type' => 'object',
        'properties' => [
            'party_name' => ['type' => 'string'], 'party_mobile' => ['type' => 'string'], 'party_address' => ['type' => 'string'],
            'bill_no' => ['type' => 'string'], 'bill_date' => ['type' => 'string'],
            'bill_type' => ['type' => 'string', 'enum' => ['GST', 'NONGST']],
            'lines' => ['type' => 'array', 'items' => [
                'type' => 'object',
                'properties' => [
                    'description' => ['type' => 'string'], 'qty' => $num, 'unit' => ['type' => 'string'], 'rate' => $num,
                    'gst_rate' => $num, 'hsn' => ['type' => 'string'], 'item_id' => ['type' => ['integer', 'null']],
                ],
                'required' => ['description', 'qty', 'unit', 'rate', 'gst_rate', 'hsn', 'item_id'],
                'additionalProperties' => false,
            ]],
            'paid_amount' => $num, 'total' => $num, 'notes' => ['type' => 'string'],
        ],
        'required' => ['party_name', 'party_mobile', 'party_address', 'bill_no', 'bill_date', 'bill_type', 'lines', 'paid_amount', 'total', 'notes'],
        'additionalProperties' => false,
    ];

    @set_time_limit(180);
    try {
        $client = new \Anthropic\Client(apiKey: $key);
        $msg = $client->messages->create(
            model: 'claude-opus-5-5',
            maxTokens: 16000,
            messages: [['role' => 'user', 'content' => [$block, ['type' => 'text', 'text' => $prompt]]]],
            outputConfig: ['format' => ['type' => 'json_schema', 'schema' => $schema]],
        );
    } catch (\Throwable $e) {
        error_log('scan/bill: ' . $e->getMessage());
        fail('Scan nahi ho paya, thodi der baad try karein', 502);
    }
    if ($msg->stopReason === 'refusal') fail('Ye photo scan nahi ho saki');
    if ($msg->stopReason === 'max_tokens') fail('Bill bahut lamba hai, do hisson me photo lein');
    $out = null;
    foreach ($msg->content as $b) if ($b->type === 'text') { $out = json_decode($b->text, true); break; }
    if (!is_array($out)) fail('Bill padh nahi paya, saaf photo lein');

    // Fill item details (unit/hsn/gst) from the master for matched rows.
    $byId = [];
    foreach (rows('SELECT id, name, unit, hsn, gst_rate FROM items') as $i) $byId[(int) $i['id']] = $i;
    foreach ($out['lines'] as &$l) {
        $id = (int) ($l['item_id'] ?? 0);
        if ($id && isset($byId[$id])) {
            $l['unit'] = $l['unit'] ?: $byId[$id]['unit'];
            $l['hsn'] = $l['hsn'] ?: (string) $byId[$id]['hsn'];
            if (!(float) $l['gst_rate'] && $out['bill_type'] === 'GST') $l['gst_rate'] = (float) $byId[$id]['gst_rate'];
        } else $l['item_id'] = null;
    }
    unset($l);
    if (!preg_match('~^\d{4}-\d{2}-\d{2}$~', $out['bill_date'])) $out['bill_date'] = '';

    $out['match'] = scan_match($kind, $out['party_name'], $out['party_mobile']);
    $out['file'] = 'files/' . $tok;
    return $out;
});
