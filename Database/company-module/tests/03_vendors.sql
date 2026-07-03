-- ============================================================================
-- Test Query 03: Vendors Table Verification
-- ============================================================================
-- Purpose: Verify vendor records, GSTIN validation, and state distribution
-- ============================================================================

-- 1. List all vendors with GST registration status
SELECT
    v.id,
    v.vendor_name,
    v.gstin,
    v.city,
    v.state,
    v.contact_person,
    CASE
        WHEN v.gstin IS NOT NULL THEN 'Registered'
        ELSE 'Unregistered'
    END AS gst_status
FROM
    vendors v
ORDER BY
    v.vendor_name;


-- 2. Count vendors by state
SELECT
    state,
    COUNT(*) AS vendor_count
FROM
    vendors
GROUP BY
    state
ORDER BY
    vendor_count DESC, state;


-- 3. List registered vendors (with GSTIN)
SELECT
    vendor_name,
    gstin,
    pan,
    city,
    state
FROM
    vendors
WHERE
    gstin IS NOT NULL
ORDER BY
    state, vendor_name;


-- 4. List unregistered vendors (without GSTIN)
SELECT
    vendor_name,
    contact_person,
    city,
    state
FROM
    vendors
WHERE
    gstin IS NULL
ORDER BY
    vendor_name;


-- 5. Verify GSTIN format for registered vendors
SELECT
    vendor_name,
    gstin,
    LENGTH(gstin) AS gstin_length,
    CASE
        WHEN LENGTH(gstin) = 15 THEN 'VALID'
        ELSE 'INVALID'
    END AS gstin_format
FROM
    vendors
WHERE
    gstin IS NOT NULL;


-- 6. Vendors with intra-state vs inter-state relationship to company
SELECT
    v.vendor_name,
    v.state AS vendor_state,
    c.state AS company_state,
    CASE
        WHEN v.state = c.state THEN 'INTRA-STATE (CGST + SGST)'
        ELSE 'INTER-STATE (IGST)'
    END AS gst_treatment
FROM
    vendors v
CROSS JOIN
    company c
ORDER BY
    gst_treatment, v.vendor_name;


-- 7. Total vendor count
SELECT COUNT(*) AS total_vendors FROM vendors;


-- Expected results with seed data:
-- Total vendors: 10
-- Registered: 9, Unregistered: 1 (Jaipur Catering Services)
-- Intra-state (Maharashtra): Rajesh Office Supplies, Maharashtra Electricals
-- Inter-state: remaining 8 vendors
