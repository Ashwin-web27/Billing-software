-- ============================================================================
-- Test Query 04: Expenses Table Verification
-- ============================================================================
-- Purpose: Verify expense records, vendor linkage, and approval workflow
-- ============================================================================

-- 1. List all expenses with vendor details
SELECT
    e.id,
    e.expense_date,
    e.category,
    e.description,
    e.amount,
    e.gst_amount,
    e.status,
    COALESCE(v.vendor_name, '— No Vendor —') AS vendor_name,
    e.reference_number
FROM
    expenses e
LEFT JOIN
    vendors v ON v.id = e.vendor_id
ORDER BY
    e.expense_date DESC;


-- 2. Total expenses by category
SELECT
    category,
    COUNT(*) AS expense_count,
    SUM(amount) AS total_amount,
    SUM(gst_amount) AS total_gst
FROM
    expenses
GROUP BY
    category
ORDER BY
    total_amount DESC;


-- 3. Expenses by status (approval workflow analysis)
SELECT
    status,
    COUNT(*) AS expense_count,
    SUM(amount) AS total_amount
FROM
    expenses
GROUP BY
    status
ORDER BY
    CASE status
        WHEN 'DRAFT' THEN 1
        WHEN 'SUBMITTED' THEN 2
        WHEN 'APPROVED' THEN 3
        WHEN 'REJECTED' THEN 4
        WHEN 'PAID' THEN 5
    END;


-- 4. Vendor-linked expenses with vendor details
SELECT
    v.vendor_name,
    v.city,
    v.state,
    COUNT(e.id) AS expense_count,
    SUM(e.amount) AS total_spent
FROM
    expenses e
JOIN
    vendors v ON v.id = e.vendor_id
GROUP BY
    v.vendor_name, v.city, v.state
ORDER BY
    total_spent DESC;


-- 5. Expenses without vendor linkage
SELECT
    expense_date,
    category,
    description,
    amount,
    status
FROM
    expenses
WHERE
    vendor_id IS NULL
ORDER BY
    expense_date;


-- 6. Monthly expense summary
SELECT
    TO_CHAR(expense_date, 'YYYY-MM') AS month,
    COUNT(*) AS expense_count,
    SUM(amount) AS total_amount,
    SUM(gst_amount) AS total_gst_input_credit,
    SUM(amount) - SUM(gst_amount) AS net_expense
FROM
    expenses
GROUP BY
    TO_CHAR(expense_date, 'YYYY-MM')
ORDER BY
    month;


-- Expected results with seed data:
-- Total expenses: 20
-- Status: DRAFT=3, SUBMITTED=3, APPROVED=5, REJECTED=1, PAID=8
-- Highest category by amount: SALARIES (₹3,25,000)
