-- ============================================================================
-- Test 05: Business Reports
-- ============================================================================

-- 1. RECEIVABLES REPORT — Outstanding by customer
SELECT '--- Outstanding Receivables Report ---' AS test;
SELECT
    c.customer_name,
    c.state,
    COUNT(i.id) AS unpaid_invoices,
    SUM(i.balance_due) AS total_outstanding,
    MIN(i.due_date) AS earliest_due,
    MAX(i.due_date) AS latest_due
FROM customers c
JOIN invoices i ON i.customer_id = c.id
WHERE i.balance_due > 0
GROUP BY c.id, c.customer_name, c.state
ORDER BY total_outstanding DESC;


-- 2. SALES SUMMARY — by date range
SELECT '--- Sales Summary (June 2026) ---' AS test;
SELECT
    COUNT(*) AS total_invoices,
    SUM(subtotal) AS total_subtotal,
    SUM(cgst) AS total_cgst,
    SUM(sgst) AS total_sgst,
    SUM(igst) AS total_igst,
    SUM(discount) AS total_discounts,
    SUM(total_amount) AS total_revenue,
    SUM(amount_paid) AS total_collected,
    SUM(balance_due) AS total_outstanding
FROM invoices
WHERE invoice_date >= '2026-06-01' AND invoice_date < '2026-07-01';


-- 3. GSTR-1 STYLE — Outward supplies summary
SELECT '--- GSTR-1 Style: Outward Supplies (June 2026) ---' AS test;
SELECT
    c.gstin AS customer_gstin,
    c.customer_name,
    c.state AS place_of_supply,
    i.invoice_number,
    i.invoice_date,
    i.subtotal AS taxable_value,
    i.cgst,
    i.sgst,
    i.igst,
    i.total_amount AS invoice_value,
    CASE WHEN c.gstin IS NOT NULL THEN 'B2B' ELSE 'B2C' END AS supply_type
FROM invoices i
JOIN customers c ON c.id = i.customer_id
WHERE i.invoice_date >= '2026-06-01' AND i.invoice_date < '2026-07-01'
  AND i.status != 'DRAFT'
ORDER BY i.invoice_date, i.invoice_number;


-- 4. GSTR-2 STYLE — Inward supplies (purchases) summary
SELECT '--- GSTR-2 Style: Inward Supplies (June 2026) ---' AS test;
SELECT
    v.gstin AS vendor_gstin,
    v.vendor_name,
    v.state AS place_of_supply,
    po.po_number,
    po.po_date,
    po.subtotal AS taxable_value,
    po.cgst,
    po.sgst,
    po.igst,
    po.total_amount AS po_value
FROM purchase_orders po
JOIN vendors v ON v.id = po.vendor_id
WHERE po.po_date >= '2026-06-01' AND po.po_date < '2026-07-01'
ORDER BY po.po_date, po.po_number;


-- 5. HSN/SAC-WISE SUMMARY
SELECT '--- HSN/SAC-wise Sales Summary ---' AS test;
SELECT
    p.hsn_sac_code,
    p.product_name,
    p.gst_rate AS current_gst_rate,
    SUM(ii.quantity) AS total_quantity,
    SUM(ii.quantity * ii.unit_price) AS taxable_value,
    SUM(ii.tax_amount) AS total_tax,
    SUM(ii.line_total) AS total_value
FROM invoice_items ii
JOIN products p ON p.id = ii.product_id
JOIN invoices i ON i.id = ii.invoice_id
WHERE i.status != 'DRAFT'
GROUP BY p.hsn_sac_code, p.product_name, p.gst_rate
ORDER BY total_value DESC;


-- 6. EXPENSE SUMMARY
SELECT '--- Expense Summary ---' AS test;
SELECT
    category::TEXT AS category,
    COUNT(*) AS expense_count,
    SUM(amount) AS total_amount,
    SUM(gst_amount) AS claimable_gst
FROM expenses
GROUP BY category
ORDER BY total_amount DESC;


-- 7. STOCK VALUATION REPORT
SELECT '--- Stock Valuation Report ---' AS test;
SELECT
    p.product_name,
    p.sku,
    p.cost_price,
    p.selling_price,
    COALESCE(SUM(sl.quantity_change), 0) AS current_stock,
    COALESCE(SUM(sl.quantity_change), 0) * p.cost_price AS cost_value,
    COALESCE(SUM(sl.quantity_change), 0) * p.selling_price AS retail_value
FROM products p
LEFT JOIN stock_ledger sl ON sl.product_id = p.id
GROUP BY p.id, p.product_name, p.sku, p.cost_price, p.selling_price
ORDER BY retail_value DESC;


-- 8. MONTHLY PROFIT OVERVIEW (Sales - Cost of Goods Sold)
SELECT '--- Monthly Profit Overview ---' AS test;
SELECT
    SUM(i.subtotal) AS total_sales,
    SUM(ii.quantity * p.cost_price) AS total_cogs,
    SUM(i.subtotal) - SUM(ii.quantity * p.cost_price) AS gross_profit,
    ROUND(
        100.0 * (SUM(i.subtotal) - SUM(ii.quantity * p.cost_price)) / NULLIF(SUM(i.subtotal), 0),
        1
    ) AS gross_margin_pct
FROM invoices i
JOIN invoice_items ii ON ii.invoice_id = i.id
JOIN products p ON p.id = ii.product_id
WHERE i.status != 'DRAFT';
