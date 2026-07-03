-- ============================================================================
-- Test 07: Constraint Validation Tests
-- ============================================================================
-- Each test should FAIL with a constraint violation error.
-- Run each block individually to verify constraints are enforced.
-- ============================================================================

-- -------------------------------------------------------
-- TEST 1: Customer GSTIN must be exactly 15 chars
-- Expected: chk_customers_gstin violation
-- -------------------------------------------------------
SELECT '--- TEST 1: Invalid GSTIN length ---' AS test;
DO $$
BEGIN
    INSERT INTO customers (company_id, customer_name, gstin, billing_address, state)
    VALUES ('f47ac10b-58cc-4372-a567-0e02b2c3d479', 'Bad GSTIN Co.', '123', 'Test', 'Maharashtra');
    RAISE NOTICE 'TEST 1 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 1 PASSED — GSTIN validation caught';
END $$;


-- -------------------------------------------------------
-- TEST 2: Invoice amount must be non-negative
-- Expected: chk_invoices_total violation
-- -------------------------------------------------------
SELECT '--- TEST 2: Negative invoice total ---' AS test;
DO $$
BEGIN
    INSERT INTO invoices (company_id, customer_id, invoice_number, total_amount)
    VALUES (
        'f47ac10b-58cc-4372-a567-0e02b2c3d479',
        'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
        'INV-TEST-NEG', -100.00
    );
    RAISE NOTICE 'TEST 2 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 2 PASSED — negative total caught';
END $$;


-- -------------------------------------------------------
-- TEST 3: Payment amount must be positive
-- Expected: chk_payments_amount violation
-- -------------------------------------------------------
SELECT '--- TEST 3: Zero payment amount ---' AS test;
DO $$
BEGIN
    INSERT INTO payments (invoice_id, amount, method)
    VALUES ('i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01', 0.00, 'CASH');
    RAISE NOTICE 'TEST 3 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 3 PASSED — zero payment caught';
END $$;


-- -------------------------------------------------------
-- TEST 4: Invoice number must be unique
-- Expected: uq_invoice_number violation
-- -------------------------------------------------------
SELECT '--- TEST 4: Duplicate invoice number ---' AS test;
DO $$
BEGIN
    INSERT INTO invoices (company_id, customer_id, invoice_number)
    VALUES (
        'f47ac10b-58cc-4372-a567-0e02b2c3d479',
        'e1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b5c',
        'INV-2026-001'  -- already exists
    );
    RAISE NOTICE 'TEST 4 FAILED — insert should not succeed';
EXCEPTION
    WHEN unique_violation THEN
        RAISE NOTICE 'TEST 4 PASSED — duplicate invoice number caught';
END $$;


-- -------------------------------------------------------
-- TEST 5: Quotation item quantity must be positive
-- Expected: chk_qi_quantity violation
-- -------------------------------------------------------
SELECT '--- TEST 5: Zero quantity in quotation item ---' AS test;
DO $$
BEGIN
    INSERT INTO quotation_items (quotation_id, product_id, quantity, unit_price, gst_rate_snapshot)
    VALUES (
        'q1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01',
        '11111111-1111-4111-8111-111111111111',
        0, 350.00, 18.00
    );
    RAISE NOTICE 'TEST 5 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 5 PASSED — zero quantity caught';
END $$;


-- -------------------------------------------------------
-- TEST 6: E-way bill pincode must be 6 digits
-- Expected: chk_ewb_from_pin violation
-- -------------------------------------------------------
SELECT '--- TEST 6: Invalid pincode in e-way bill ---' AS test;
DO $$
BEGIN
    INSERT INTO e_way_bills (invoice_id, from_pincode)
    VALUES ('i1a2b3c4-d5e6-4f7a-8b9c-0d1e2f3a4b01', 'ABC123');
    RAISE NOTICE 'TEST 6 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 6 PASSED — invalid pincode caught';
END $$;


-- -------------------------------------------------------
-- TEST 7: Customer FK — cannot reference non-existent company
-- Expected: fk_customers_company violation
-- -------------------------------------------------------
SELECT '--- TEST 7: Invalid company FK ---' AS test;
DO $$
BEGIN
    INSERT INTO customers (company_id, customer_name, billing_address, state)
    VALUES ('00000000-0000-0000-0000-000000000000', 'Ghost Co.', 'Nowhere', 'Maharashtra');
    RAISE NOTICE 'TEST 7 FAILED — insert should not succeed';
EXCEPTION
    WHEN foreign_key_violation THEN
        RAISE NOTICE 'TEST 7 PASSED — invalid company FK caught';
END $$;


-- -------------------------------------------------------
-- TEST 8: Tax rate percentage must be 0–100
-- Expected: chk_tax_rate_percentage violation
-- -------------------------------------------------------
SELECT '--- TEST 8: Tax rate > 100% ---' AS test;
DO $$
BEGIN
    INSERT INTO tax_rates (company_id, rate_name, rate_percentage)
    VALUES ('f47ac10b-58cc-4372-a567-0e02b2c3d479', 'Crazy Tax', 150.00);
    RAISE NOTICE 'TEST 8 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 8 PASSED — invalid tax rate caught';
END $$;


-- -------------------------------------------------------
-- TEST 9: Customer pincode must be exactly 6 digits
-- Expected: chk_customers_pincode violation
-- -------------------------------------------------------
SELECT '--- TEST 9: Non-numeric pincode ---' AS test;
DO $$
BEGIN
    INSERT INTO customers (company_id, customer_name, billing_address, state, pincode)
    VALUES ('f47ac10b-58cc-4372-a567-0e02b2c3d479', 'Bad Pin Co.', 'Test', 'Maharashtra', 'ABCDEF');
    RAISE NOTICE 'TEST 9 FAILED — insert should not succeed';
EXCEPTION
    WHEN check_violation THEN
        RAISE NOTICE 'TEST 9 PASSED — non-numeric pincode caught';
END $$;


-- -------------------------------------------------------
-- SUMMARY
-- -------------------------------------------------------
SELECT '--- All 9 constraint tests completed ---' AS summary;
SELECT 'If all tests show PASSED, constraints are correctly enforced.' AS note;
