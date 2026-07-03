-- ============================================================================
-- Test 04: Payment Queries
-- ============================================================================

-- 1. All payments with invoice details
SELECT '--- All Payments ---' AS test;
SELECT
    p.payment_date,
    i.invoice_number,
    c.customer_name,
    p.amount,
    p.method,
    p.reference_number,
    p.notes
FROM payments p
JOIN invoices i ON i.id = p.invoice_id
JOIN customers c ON c.id = i.customer_id
ORDER BY p.payment_date, i.invoice_number;


-- 2. Payment summary by method
SELECT '--- Payments by Method ---' AS test;
SELECT
    method,
    COUNT(*) AS payment_count,
    SUM(amount) AS total_amount
FROM payments
GROUP BY method
ORDER BY total_amount DESC;


-- 3. Verify invoice balance accuracy
SELECT '--- Invoice Balance Verification ---' AS test;
SELECT
    i.invoice_number,
    i.total_amount,
    i.amount_paid AS recorded_paid,
    COALESCE(SUM(p.amount), 0) AS actual_paid,
    i.balance_due AS recorded_balance,
    i.total_amount - COALESCE(SUM(p.amount), 0) AS actual_balance,
    CASE
        WHEN i.amount_paid = COALESCE(SUM(p.amount), 0)
        THEN '✓ MATCHES'
        ELSE '✗ MISMATCH'
    END AS paid_check
FROM invoices i
LEFT JOIN payments p ON p.invoice_id = i.id
GROUP BY i.id, i.invoice_number, i.total_amount, i.amount_paid, i.balance_due
ORDER BY i.invoice_number;


-- 4. Daily collection report
SELECT '--- Daily Collections ---' AS test;
SELECT
    payment_date,
    COUNT(*) AS payments,
    SUM(amount) AS total_collected
FROM payments
GROUP BY payment_date
ORDER BY payment_date;


-- 5. Payments for a specific invoice
SELECT '--- Payments for INV-2026-003 (Partial) ---' AS test;
SELECT
    p.payment_date,
    p.amount,
    p.method,
    p.reference_number,
    SUM(p.amount) OVER (ORDER BY p.payment_date) AS running_total
FROM payments p
JOIN invoices i ON i.id = p.invoice_id
WHERE i.invoice_number = 'INV-2026-003'
ORDER BY p.payment_date;
