-- ============================================================================
-- Test 02: Quotation Queries
-- ============================================================================

-- 1. All quotations with customer details
SELECT '--- All Quotations ---' AS test;
SELECT
    q.quote_number,
    c.customer_name,
    q.quote_date,
    q.valid_until,
    q.status,
    q.subtotal,
    q.cgst + q.sgst AS state_tax,
    q.igst,
    q.discount,
    q.total_amount
FROM quotations q
JOIN customers c ON c.id = q.customer_id
ORDER BY q.quote_date DESC;


-- 2. Quotation count by status
SELECT '--- Quotations by Status ---' AS test;
SELECT
    status,
    COUNT(*) AS count,
    SUM(total_amount) AS total_value
FROM quotations
GROUP BY status
ORDER BY status;


-- 3. Quotation with line items (expanded)
SELECT '--- Quotation Line Items (Q1: QT-2026-001) ---' AS test;
SELECT
    q.quote_number,
    p.product_name,
    qi.quantity,
    qi.unit_price,
    qi.gst_rate_snapshot AS gst_pct,
    qi.tax_amount,
    qi.line_total
FROM quotation_items qi
JOIN quotations q ON q.id = qi.quotation_id
JOIN products p ON p.id = qi.product_id
WHERE q.quote_number = 'QT-2026-001'
ORDER BY p.product_name;


-- 4. Conversion rate (accepted/converted vs total)
SELECT '--- Quotation Conversion Rate ---' AS test;
SELECT
    COUNT(*) AS total_quotations,
    COUNT(*) FILTER (WHERE status IN ('ACCEPTED', 'CONVERTED')) AS accepted_or_converted,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE status IN ('ACCEPTED', 'CONVERTED')) / NULLIF(COUNT(*), 0),
        1
    ) AS conversion_rate_pct
FROM quotations;


-- 5. GST verification: intra vs inter-state tax split
SELECT '--- GST Split Verification ---' AS test;
SELECT
    q.quote_number,
    c.customer_name,
    c.state AS customer_state,
    CASE WHEN c.state = 'Maharashtra' THEN 'Intra-State' ELSE 'Inter-State' END AS tax_type,
    q.cgst,
    q.sgst,
    q.igst,
    CASE
        WHEN c.state = 'Maharashtra' AND q.igst = 0 AND q.cgst > 0 THEN '✓ CORRECT'
        WHEN c.state != 'Maharashtra' AND q.igst > 0 AND q.cgst = 0 THEN '✓ CORRECT'
        ELSE '✗ CHECK'
    END AS gst_check
FROM quotations q
JOIN customers c ON c.id = q.customer_id
ORDER BY q.quote_number;
