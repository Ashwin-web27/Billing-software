-- ============================================================================
-- Test Query 06: Constraint & Validation Tests
-- ============================================================================
-- Purpose: Verify that all CHECK, UNIQUE, FK, and NOT NULL constraints
--          are enforced correctly. Each test is expected to FAIL with
--          a specific error — confirming the constraint works.
-- ============================================================================
-- IMPORTANT: Run each block individually. Each is designed to fail.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- TEST 1: Company — GSTIN must be exactly 15 characters
-- Expected: CHECK constraint violation (chk_company_gstin)
-- ---------------------------------------------------------------------------
INSERT INTO company (company_name, gstin, pan, address, city, state, pincode, phone, email)
VALUES ('Test Co', '27AAB', 'AABCT9999X', '1 Test Rd', 'Mumbai', 'Maharashtra', '400001', '+910000000000', 'test1@test.in');


-- ---------------------------------------------------------------------------
-- TEST 2: Company — PAN must be exactly 10 characters
-- Expected: CHECK constraint violation (chk_company_pan)
-- ---------------------------------------------------------------------------
INSERT INTO company (company_name, gstin, pan, address, city, state, pincode, phone, email)
VALUES ('Test Co', '27AABCT9999X1Z5', 'ABC', '1 Test Rd', 'Mumbai', 'Maharashtra', '400001', '+910000000000', 'test2@test.in');


-- ---------------------------------------------------------------------------
-- TEST 3: Company — Pincode must be 6 digits
-- Expected: CHECK constraint violation (chk_company_pincode)
-- ---------------------------------------------------------------------------
INSERT INTO company (company_name, gstin, pan, address, city, state, pincode, phone, email)
VALUES ('Test Co', '27AABCT9999X1Z5', 'AABCT9999X', '1 Test Rd', 'Mumbai', 'Maharashtra', 'ABC123', '+910000000000', 'test3@test.in');


-- ---------------------------------------------------------------------------
-- TEST 4: Company — Duplicate GSTIN
-- Expected: UNIQUE constraint violation (uq_company_gstin)
-- ---------------------------------------------------------------------------
INSERT INTO company (company_name, gstin, pan, address, city, state, pincode, phone, email)
VALUES ('Duplicate Co', '27AABCS1234A1Z5', 'AABCX9999Y', '2 Test Rd', 'Pune', 'Maharashtra', '411001', '+910000000001', 'dup@test.in');


-- ---------------------------------------------------------------------------
-- TEST 5: Users — Invalid email format
-- Expected: CHECK constraint violation (chk_users_email)
-- ---------------------------------------------------------------------------
INSERT INTO users (company_id, full_name, email, password_hash, role, status)
VALUES ('c0000000-0000-0000-0000-000000000001', 'Bad Email User', 'not-an-email', '$2b$12$placeholder', 'STAFF', 'ACTIVE');


-- ---------------------------------------------------------------------------
-- TEST 6: Users — Duplicate email
-- Expected: UNIQUE constraint violation (uq_users_email)
-- ---------------------------------------------------------------------------
INSERT INTO users (company_id, full_name, email, password_hash, role, status)
VALUES ('c0000000-0000-0000-0000-000000000001', 'Dup User', 'ashwin.mehta@shreekrishna.co.in', '$2b$12$placeholder', 'STAFF', 'ACTIVE');


-- ---------------------------------------------------------------------------
-- TEST 7: Users — Invalid company_id (FK violation)
-- Expected: FOREIGN KEY constraint violation (fk_users_company)
-- ---------------------------------------------------------------------------
INSERT INTO users (company_id, full_name, email, password_hash, role, status)
VALUES ('00000000-0000-0000-0000-000000000000', 'Ghost User', 'ghost@test.in', '$2b$12$placeholder', 'STAFF', 'ACTIVE');


-- ---------------------------------------------------------------------------
-- TEST 8: Vendors — GSTIN must be 15 chars if provided
-- Expected: CHECK constraint violation (chk_vendors_gstin)
-- ---------------------------------------------------------------------------
INSERT INTO vendors (company_id, vendor_name, gstin)
VALUES ('c0000000-0000-0000-0000-000000000001', 'Bad GSTIN Vendor', '27AAB');


-- ---------------------------------------------------------------------------
-- TEST 9: Expenses — Amount cannot be negative
-- Expected: CHECK constraint violation (chk_expenses_amount)
-- ---------------------------------------------------------------------------
INSERT INTO expenses (company_id, category, description, amount, expense_date, status)
VALUES ('c0000000-0000-0000-0000-000000000001', 'RENT', 'Negative expense', -5000.00, '2026-06-01', 'DRAFT');


-- ---------------------------------------------------------------------------
-- TEST 10: Expenses — GST amount cannot be negative
-- Expected: CHECK constraint violation (chk_expenses_gst_amount)
-- ---------------------------------------------------------------------------
INSERT INTO expenses (company_id, category, description, amount, gst_amount, expense_date, status)
VALUES ('c0000000-0000-0000-0000-000000000001', 'UTILITIES', 'Negative GST', 1000.00, -100.00, '2026-06-01', 'DRAFT');


-- ---------------------------------------------------------------------------
-- TEST 11: Expenses — Invalid vendor_id (FK violation)
-- Expected: FOREIGN KEY constraint violation (fk_expenses_vendor)
-- ---------------------------------------------------------------------------
INSERT INTO expenses (company_id, vendor_id, category, description, amount, expense_date, status)
VALUES ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'TRAVEL', 'Ghost vendor', 1000.00, '2026-06-01', 'DRAFT');


-- ---------------------------------------------------------------------------
-- TEST 12: Cannot delete a company that has users (FK RESTRICT)
-- Expected: FOREIGN KEY constraint violation (fk_users_company)
-- ---------------------------------------------------------------------------
DELETE FROM company WHERE id = 'c0000000-0000-0000-0000-000000000001';


-- ---------------------------------------------------------------------------
-- SUMMARY: All 12 tests above should produce errors.
-- If any INSERT/DELETE succeeds, the corresponding constraint is missing.
-- ---------------------------------------------------------------------------
