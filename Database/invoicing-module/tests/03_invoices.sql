-- ============================================================================
-- Test 03: Invoice Queries
-- ============================================================================

-- 1. All invoices with customer details
SELECT '--- All Invoices ---' AS test;
SELECT
    i.invoice_number,
    c.customer_name,
    i.invoice_date,
    i.due_date,
    i.status,
    i.subtotal,
    i.cgst + i.sgst AS state_tax,
    i.igst,
    i.discount,
    i.total_amount,
    i.amount_paid,
    i.balance_due,
    i.place_of_supply
FROM invoices i
JOIN customers c ON c.id = i.customer_id
ORDER BY i.invoice_number;


-- 2. Invoice count and value by status
SELECT '--- Invoices by Status ---' AS test;
SELECT
    status,
    COUNT(*) AS count,
    SUM(total_amount) AS total_value,
    SUM(amount_paid) AS total_collected,
    SUM(balance_due) AS total_outstanding
FROM invoices
GROUP BY status
ORDER BY status;


-- 3. Invoice with line items (expanded)
SELECT '--- Invoice Line Items (INV-2026-003) ---' AS test;
SELECT
    i.invoice_number,
    p.product_name,
    p.hsn_sac_code,
    ii.quantity,
    ii.unit_price,
    ii.gst_rate_snapshot AS gst_pct,
    ii.tax_amount,
    ii.line_total
FROM invoice_items ii
JOIN invoices i ON i.id = ii.invoice_id
JOIN products p ON p.id = ii.product_id
WHERE i.invoice_number = 'INV-2026-003'
ORDER BY p.product_name;


-- 4. Sequential invoice number check
SELECT '--- Invoice Number Sequence ---' AS test;
SELECT
    invoice_number,
    invoice_date,
    status,
    LAG(invoice_number) OVER (ORDER BY invoice_number) AS prev_number
FROM invoices
ORDER BY invoice_number;


-- 5. GST verification: intra vs inter-state
SELECT '--- GST Split Verification ---' AS test;
SELECT
    i.invoice_number,
    c.customer_name,
    c.state AS customer_state,
    i.place_of_supply,
    CASE WHEN c.state = 'Maharashtra' THEN 'Intra-State' ELSE 'Inter-State' END AS tax_type,
    i.cgst,
    i.sgst,
    i.igst,
    CASE
        WHEN c.state = 'Maharashtra' AND i.igst = 0 AND i.cgst > 0 THEN '✓ CORRECT'
        WHEN c.state != 'Maharashtra' AND i.igst > 0 AND i.cgst = 0 THEN '✓ CORRECT'
        ELSE '✗ CHECK'
    END AS gst_check
FROM invoices i
JOIN customers c ON c.id = i.customer_id
ORDER BY i.invoice_number;


-- 6. Outstanding invoices
SELECT '--- Outstanding Invoices ---' AS test;
SELECT
    i.invoice_number,
    c.customer_name,
    i.total_amount,
    i.amount_paid,
    i.balance_due,
    i.due_date,
    CASE WHEN i.due_date < CURRENT_DATE THEN 'OVERDUE' ELSE 'CURRENT' END AS age_status
FROM invoices i
JOIN customers c ON c.id = i.customer_id
WHERE i.balance_due > 0
ORDER BY i.due_date;


-- 7. Invoices converted from quotations
SELECT '--- Quotation → Invoice Conversions ---' AS test;
SELECT
    q.quote_number,
    i.invoice_number,
    q.total_amount AS quote_total,
    i.total_amount AS invoice_total,
    q.status AS quote_status,
    i.status AS invoice_status
FROM invoices i
JOIN quotations q ON q.id = i.quotation_id
ORDER BY i.invoice_number;
