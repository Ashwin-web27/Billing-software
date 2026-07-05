-- ============================================================================
-- Test Query 01: Company Table Verification
-- ============================================================================
-- Purpose: Verify company record integrity and constraint enforcement
-- ============================================================================

-- 1. Retrieve the company record
SELECT
    id,
    company_name,
    gstin,
    pan,
    city,
    state,
    pincode,
    phone,
    email
FROM
    company;


-- 2. Verify GSTIN format (should be 15 characters)
SELECT
    company_name,
    gstin,
    LENGTH(gstin) AS gstin_length,
    CASE
        WHEN LENGTH(gstin) = 15 THEN 'VALID'
        ELSE 'INVALID'
    END AS gstin_status
FROM
    company;


-- 3. Verify PAN format (should be 10 characters)
SELECT
    company_name,
    pan,
    LENGTH(pan) AS pan_length,
    CASE
        WHEN LENGTH(pan) = 10 THEN 'VALID'
        ELSE 'INVALID'
    END AS pan_status
FROM
    company;


-- 4. Verify PIN code format (should be 6 digits)
SELECT
    company_name,
    pincode,
    CASE
        WHEN pincode ~ '^\d{6}$' THEN 'VALID'
        ELSE 'INVALID'
    END AS pincode_status
FROM
    company;


-- 5. Count total companies (should be 1 for seed data)
SELECT COUNT(*) AS total_companies FROM company;


-- Expected results with seed data:
-- ┌────────────────────────────────────┬─────────────────┬────────────┬─────────┬─────────────┐
-- │ Company Name                       │ GSTIN           │ PAN        │ City    │ State       │
-- ├────────────────────────────────────┼─────────────────┼────────────┼─────────┼─────────────┤
-- │ Shree Krishna Enterprises Pvt Ltd  │ 27AABCS1234A1Z5 │ AABCS1234A │ Mumbai  │ Maharashtra │
-- └────────────────────────────────────┴─────────────────┴────────────┴─────────┴─────────────┘
