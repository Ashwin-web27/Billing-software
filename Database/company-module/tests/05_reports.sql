-- ============================================================================
-- Test Query 05: Cross-Module Reports
-- ============================================================================
-- Purpose: Business reports that span company, users, vendors, and expenses
-- ============================================================================

-- 1. Company Expense Dashboard — Summary by category and status
SELECT
    c.company_name,
    e.category,
    e.status,
    COUNT(*) AS count,
    SUM(e.amount) AS total_amount,
    SUM(e.gst_amount) AS gst_input_credit
FROM
    expenses e
JOIN
    company c ON c.id = e.company_id
GROUP BY
    c.company_name, e.category, e.status
ORDER BY
    e.category, e.status;


-- 2. Top 5 Vendors by Total Expense Spend
SELECT
    v.vendor_name,
    v.city,
    v.state,
    COUNT(e.id) AS number_of_expenses,
    SUM(e.amount) AS total_spent,
    SUM(e.gst_amount) AS total_gst
FROM
    vendors v
LEFT JOIN
    expenses e ON e.vendor_id = v.id
GROUP BY
    v.id, v.vendor_name, v.city, v.state
ORDER BY
    total_spent DESC NULLS LAST
LIMIT 5;


-- 3. GST Input Credit Report — Claimable GST from paid expenses
SELECT
    c.company_name,
    c.gstin AS company_gstin,
    SUM(e.gst_amount) AS total_gst_input_credit,
    SUM(e.amount) AS total_expense_amount,
    ROUND(
        SUM(e.gst_amount) * 100.0 / NULLIF(SUM(e.amount), 0),
        2
    ) AS effective_gst_percentage
FROM
    expenses e
JOIN
    company c ON c.id = e.company_id
WHERE
    e.status = 'PAID'
    AND e.gst_amount > 0
GROUP BY
    c.company_name, c.gstin;


-- 4. Expense Trend — Weekly aggregation
SELECT
    DATE_TRUNC('week', expense_date) AS week_start,
    COUNT(*) AS expense_count,
    SUM(amount) AS weekly_total
FROM
    expenses
GROUP BY
    DATE_TRUNC('week', expense_date)
ORDER BY
    week_start;


-- 5. Vendor × Category Matrix — What do we spend on with each vendor?
SELECT
    COALESCE(v.vendor_name, '— Internal —') AS vendor_name,
    e.category,
    SUM(e.amount) AS total_amount
FROM
    expenses e
LEFT JOIN
    vendors v ON v.id = e.vendor_id
GROUP BY
    v.vendor_name, e.category
ORDER BY
    vendor_name, e.category;


-- 6. Users in Company — Active team overview
SELECT
    c.company_name,
    COUNT(u.id) FILTER (WHERE u.status = 'ACTIVE') AS active_users,
    COUNT(u.id) FILTER (WHERE u.status = 'INACTIVE') AS inactive_users,
    COUNT(u.id) AS total_users
FROM
    company c
LEFT JOIN
    users u ON u.company_id = c.id
GROUP BY
    c.company_name;


-- Expected results with seed data:
-- Company: Shree Krishna Enterprises Pvt Ltd
-- Total expense amount (all statuses): ~₹6,97,800
-- GST input credit (PAID only): ~₹46,665
-- Active users: 4, Inactive: 1
