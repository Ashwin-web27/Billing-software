-- ============================================================================
-- Test 01: Customer Queries
-- ============================================================================

-- 1. List all customers
SELECT '--- All Customers ---' AS test;
SELECT
    c.customer_name,
    c.gstin,
    c.state,
    c.city,
    c.credit_limit
FROM customers c
ORDER BY c.customer_name;


-- 2. Count by GST registration status
SELECT '--- GST Registration Status ---' AS test;
SELECT
    CASE WHEN gstin IS NOT NULL THEN 'Registered (B2B)' ELSE 'Unregistered (B2C)' END AS gst_status,
    COUNT(*) AS customer_count
FROM customers
GROUP BY 1;


-- 3. Customers by state (for intra/inter-state analysis)
SELECT '--- Customers by State ---' AS test;
SELECT
    state,
    COUNT(*) AS customer_count
FROM customers
GROUP BY state
ORDER BY customer_count DESC;


-- 4. Customers with their invoice count and total revenue
SELECT '--- Customer Revenue Summary ---' AS test;
SELECT
    c.customer_name,
    c.state,
    COUNT(i.id) AS invoice_count,
    COALESCE(SUM(i.total_amount), 0) AS total_billed,
    COALESCE(SUM(i.amount_paid), 0) AS total_paid,
    COALESCE(SUM(i.balance_due), 0) AS total_outstanding
FROM customers c
LEFT JOIN invoices i ON i.customer_id = c.id
GROUP BY c.id, c.customer_name, c.state
ORDER BY total_billed DESC;


-- 5. Top customers by outstanding receivables
SELECT '--- Top Customers by Outstanding ---' AS test;
SELECT
    c.customer_name,
    c.phone,
    SUM(i.balance_due) AS outstanding
FROM customers c
JOIN invoices i ON i.customer_id = c.id
WHERE i.balance_due > 0
GROUP BY c.id, c.customer_name, c.phone
ORDER BY outstanding DESC;
