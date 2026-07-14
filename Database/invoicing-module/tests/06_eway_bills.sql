-- ============================================================================
-- Test 06: E-Way Bill Queries
-- ============================================================================

-- 1. All e-way bills with invoice details
SELECT '--- All E-Way Bills ---' AS test;
SELECT
    e.ewb_number,
    i.invoice_number,
    c.customer_name,
    e.status,
    e.from_state,
    e.to_state,
    e.distance_km,
    e.vehicle_number,
    e.transporter_name,
    e.generated_date,
    e.valid_until,
    i.total_amount AS invoice_value
FROM e_way_bills e
JOIN invoices i ON i.id = e.invoice_id
JOIN customers c ON c.id = i.customer_id
ORDER BY e.created_at DESC;


-- 2. E-way bills by status
SELECT '--- E-Way Bills by Status ---' AS test;
SELECT
    status,
    COUNT(*) AS count
FROM e_way_bills
GROUP BY status
ORDER BY status;


-- 3. Invoices that may need e-way bills (inter-state, > ₹50,000)
SELECT '--- Invoices Needing E-Way Bills ---' AS test;
SELECT
    i.invoice_number,
    c.customer_name,
    c.state AS customer_state,
    i.total_amount,
    CASE
        WHEN EXISTS (SELECT 1 FROM e_way_bills e WHERE e.invoice_id = i.id AND e.status != 'CANCELLED')
        THEN '✓ Has EWB'
        ELSE '⚠ No EWB'
    END AS ewb_status
FROM invoices i
JOIN customers c ON c.id = i.customer_id
WHERE c.state != 'Maharashtra'
  AND i.status != 'DRAFT'
ORDER BY i.total_amount DESC;


-- 4. Expired/expiring e-way bills
SELECT '--- Expired/Expiring E-Way Bills ---' AS test;
SELECT
    e.ewb_number,
    i.invoice_number,
    e.valid_until,
    CASE
        WHEN e.valid_until < CURRENT_DATE THEN 'EXPIRED'
        WHEN e.valid_until <= CURRENT_DATE + 1 THEN 'EXPIRING SOON'
        ELSE 'VALID'
    END AS validity_status
FROM e_way_bills e
JOIN invoices i ON i.id = e.invoice_id
WHERE e.status = 'GENERATED'
ORDER BY e.valid_until;
