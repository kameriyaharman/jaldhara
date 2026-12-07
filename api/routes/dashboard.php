<?php
declare(strict_types=1);

function month_start(int $back = 0): string { return date('Y-m-01', strtotime("first day of -$back month")); }

const JOBS_SQL = "SELECT s.id, s.job_no, s.bill_no, s.sale_date, s.work, s.doc_type, s.status, s.total, s.paid, c.name customer_name, c.village,
    b.depth_ft, b.size, b.water_flow, (SELECT ct.cert_no FROM certificates ct WHERE ct.sale_id=s.id OR (b.id IS NOT NULL AND ct.borewell_id=b.id) LIMIT 1) cert_no
  FROM sales s JOIN customers c ON c.id=s.customer_id LEFT JOIN borewells b ON b.id=s.borewell_id
  WHERE s.doc_type='invoice' AND s.status<>'cancelled'";

route('GET', '/dashboard', function () {
    require_user();
    $m0 = month_start();
    $chart = [];
    for ($i = 5; $i >= 0; $i--) {
        $a = month_start($i); $b = date('Y-m-t', strtotime($a));
        $chart[] = ['month' => date('M', strtotime($a)),
            'sales' => (float) val("SELECT COALESCE(SUM(total),0) FROM sales WHERE doc_type='invoice' AND status='final' AND sale_date BETWEEN ? AND ?", [$a, $b]),
            'purchase' => (float) val('SELECT COALESCE(SUM(total),0) FROM purchases WHERE purchase_date BETWEEN ? AND ?', [$a, $b])];
    }
    $jobs = rows(JOBS_SQL . ' ORDER BY s.sale_date DESC, s.id DESC LIMIT ' . max(4, min(50, (int) qs('jobs', 10))));
    foreach ($jobs as &$j) $j['job_status'] = job_status($j);
    $due = rows(DUE_SQL . ' ORDER BY balance DESC LIMIT 5');
    $dueAll = rows(DUE_SQL);
    return [
        'today' => date('Y-m-d'),
        'borewells_month' => (int) val('SELECT COUNT(*) FROM borewells WHERE drilled_on >= ?', [$m0]),
        'feet_month' => (int) val('SELECT COALESCE(SUM(depth_ft),0) FROM borewells WHERE drilled_on >= ?', [$m0]),
        'certs_month' => (int) val('SELECT COUNT(*) FROM certificates WHERE cert_date >= ?', [$m0]),
        'pending_tests' => count(pending_tests()),
        'sales_month' => (float) val("SELECT COALESCE(SUM(total),0) FROM sales WHERE doc_type='invoice' AND status='final' AND sale_date >= ?", [$m0]),
        'sales_bills' => (int) val("SELECT COUNT(*) FROM sales WHERE doc_type='invoice' AND status='final' AND sale_date >= ?", [$m0]),
        'today_sales' => (float) val("SELECT COALESCE(SUM(total),0) FROM sales WHERE doc_type='invoice' AND status='final' AND sale_date = CURDATE()"),
        'purchase_month' => (float) val('SELECT COALESCE(SUM(total),0) FROM purchases WHERE purchase_date >= ?', [$m0]),
        'purchase_bills' => (int) val('SELECT COUNT(*) FROM purchases WHERE purchase_date >= ?', [$m0]),
        'to_collect' => array_sum(array_column($dueAll, 'balance')),
        'due_customers' => count(array_unique(array_column($dueAll, 'customer_id'))),
        'offers_sent' => (int) val("SELECT COUNT(*) FROM offer_recipients r JOIN offers o ON o.id=r.offer_id WHERE r.status<>'pending' AND YEAR(r.sent_at)=YEAR(CURDATE())"),
        'offer_enquiries' => (int) val("SELECT COUNT(*) FROM offer_recipients r WHERE r.status='enquiry'"),
        'low_stock' => (int) val('SELECT COUNT(*) FROM items WHERE active=1 AND is_service=0 AND stock <= min_stock'),
        'customers' => (int) val('SELECT COUNT(*) FROM customers'),
        'chart' => $chart,
        'due' => $due,
        'jobs' => $jobs,
    ];
});

route('GET', '/jobs', function () {
    require_user();
    $per = min(500, max(5, (int) qs('per', 10))); $page = max(1, (int) qs('page', 1));
    $jobs = rows(JOBS_SQL . " ORDER BY s.sale_date DESC, s.id DESC LIMIT $per OFFSET " . (($page - 1) * $per));
    foreach ($jobs as &$j) $j['job_status'] = job_status($j);
    return ['rows' => $jobs, 'total' => (int) val("SELECT COUNT(*) FROM sales WHERE doc_type='invoice' AND status<>'cancelled'"), 'page' => $page, 'per' => $per];
});

// ---- Reports ----
route('GET', '/reports', function () {
    require_user();
    $from = qs('from', date('Y-04-01', strtotime(date('n') >= 4 ? 'now' : '-1 year')));
    $to = qs('to', date('Y-m-d'));
    $p = [$from, $to];
    return [
        'from' => $from, 'to' => $to,
        'monthly' => rows("SELECT m, SUM(sales) sales, SUM(purchase) purchase, SUM(collected) collected FROM (
            SELECT DATE_FORMAT(sale_date,'%Y-%m') m, SUM(total) sales, 0 purchase, 0 collected FROM sales WHERE doc_type='invoice' AND status='final' AND sale_date BETWEEN ? AND ? GROUP BY m
            UNION ALL SELECT DATE_FORMAT(purchase_date,'%Y-%m'), 0, SUM(total), 0 FROM purchases WHERE purchase_date BETWEEN ? AND ? GROUP BY 1
            UNION ALL SELECT DATE_FORMAT(pay_date,'%Y-%m'), 0, 0, SUM(amount) FROM payments WHERE party='customer' AND pay_date BETWEEN ? AND ? GROUP BY 1
          ) x GROUP BY m ORDER BY m", [...$p, ...$p, ...$p]),
        'gst' => [
            'output' => row("SELECT COALESCE(SUM(subtotal),0) taxable, COALESCE(SUM(gst_total),0) gst FROM sales WHERE doc_type='invoice' AND status='final' AND bill_type='GST' AND sale_date BETWEEN ? AND ?", $p),
            'input' => row("SELECT COALESCE(SUM(subtotal),0) taxable, COALESCE(SUM(gst_total),0) gst FROM purchases WHERE bill_type='GST' AND purchase_date BETWEEN ? AND ?", $p),
            'nongst_sales' => (float) val("SELECT COALESCE(SUM(total),0) FROM sales WHERE doc_type='invoice' AND status='final' AND bill_type='NONGST' AND sale_date BETWEEN ? AND ?", $p),
            'by_rate' => rows("SELECT si.gst_rate, si.hsn, SUM(si.amount) taxable, SUM(si.amount*si.gst_rate/100) gst FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.doc_type='invoice' AND s.status='final' AND s.bill_type='GST' AND s.sale_date BETWEEN ? AND ? GROUP BY si.gst_rate, si.hsn ORDER BY taxable DESC", $p),
        ],
        'top_items' => rows("SELECT si.description, SUM(si.qty) qty, MAX(si.unit) unit, SUM(si.amount) amount FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.doc_type='invoice' AND s.status='final' AND s.sale_date BETWEEN ? AND ? GROUP BY si.description ORDER BY amount DESC LIMIT 15", $p),
        'villages' => rows("SELECT COALESCE(c.village,'—') village, COUNT(DISTINCT c.id) customers, COUNT(DISTINCT b.id) borewells, COALESCE(SUM(b.depth_ft),0) feet FROM customers c LEFT JOIN borewells b ON b.customer_id=c.id GROUP BY c.village ORDER BY customers DESC LIMIT 25"),
        'aging' => row("SELECT
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), sale_date) <= 30 THEN total-paid END),0) d0_30,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), sale_date) BETWEEN 31 AND 60 THEN total-paid END),0) d31_60,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), sale_date) BETWEEN 61 AND 90 THEN total-paid END),0) d61_90,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), sale_date) > 90 THEN total-paid END),0) d90
            FROM sales WHERE doc_type='invoice' AND status='final' AND total-paid > 0.5"),
        'drilling' => row('SELECT COUNT(*) borewells, COALESCE(SUM(depth_ft),0) feet, COALESCE(AVG(depth_ft),0) avg_depth FROM borewells WHERE drilled_on BETWEEN ? AND ?', $p),
        'payment_modes' => rows("SELECT mode, SUM(amount) amount FROM payments WHERE party='customer' AND pay_date BETWEEN ? AND ? GROUP BY mode", $p),
    ];
});

route('GET', '/reports/export', function () {
    require_user();
    $kind = qs('kind', 'sales');
    $from = qs('from', '2000-01-01'); $to = qs('to', date('Y-m-d'));
    header('Content-Type: text/csv; charset=utf-8');
    header("Content-Disposition: attachment; filename=\"jaldhara-$kind-$from-$to.csv\"");
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF");
    if ($kind === 'purchases') {
        fputcsv($out, ['Date', 'Supplier', 'Supplier bill', 'Type', 'Taxable', 'GST', 'Total', 'Paid', 'Balance']);
        foreach (rows(PURCHASE_LIST_SQL . ' WHERE p.purchase_date BETWEEN ? AND ? ORDER BY p.purchase_date', [$from, $to]) as $r)
            fputcsv($out, [$r['purchase_date'], $r['supplier_name'], $r['supplier_bill_no'], $r['bill_type'], $r['subtotal'], $r['gst_total'], $r['total'], $r['paid'], $r['balance']]);
    } else {
        fputcsv($out, ['Date', 'Bill', 'Job', 'Customer', 'Mobile', 'Village', 'Type', 'Work', 'Taxable', 'GST', 'Total', 'Paid', 'Balance', 'Status']);
        foreach (rows(SALE_LIST_SQL . " WHERE s.doc_type='invoice' AND s.sale_date BETWEEN ? AND ? ORDER BY s.sale_date", [$from, $to]) as $r)
            fputcsv($out, [$r['sale_date'], $r['bill_no'], $r['job_no'], $r['customer_name'], $r['customer_mobile'], $r['customer_village'], $r['bill_type'], $r['work'], $r['subtotal'], $r['gst_total'], $r['total'], $r['paid'], $r['balance'], $r['status']]);
    }
    exit;
});
