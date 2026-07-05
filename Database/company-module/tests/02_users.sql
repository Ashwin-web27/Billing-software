-- ============================================================================
-- Test Query 02: Users Table Verification
-- ============================================================================
-- Purpose: Verify user records, role distribution, and constraint enforcement
-- ============================================================================

-- 1. List all users with their roles and status
SELECT
    u.id,
    u.full_name,
    u.email,
    u.phone,
    u.role,
    u.status,
    c.company_name
FROM
    users u
JOIN
    company c ON c.id = u.company_id
ORDER BY
    u.role, u.full_name;


-- 2. Count users by role
SELECT
    role,
    COUNT(*) AS user_count
FROM
    users
GROUP BY
    role
ORDER BY
    role;


-- 3. Count users by status
SELECT
    status,
    COUNT(*) AS user_count
FROM
    users
GROUP BY
    status
ORDER BY
    status;


-- 4. List active users only
SELECT
    full_name,
    email,
    role
FROM
    users
WHERE
    status = 'ACTIVE'
ORDER BY
    full_name;


-- 5. Find users by role (e.g. all ADMINs)
SELECT
    full_name,
    email,
    phone,
    status
FROM
    users
WHERE
    role = 'ADMIN';


-- 6. Verify email uniqueness — count should equal total rows
SELECT
    COUNT(DISTINCT email) AS unique_emails,
    COUNT(*) AS total_users,
    CASE
        WHEN COUNT(DISTINCT email) = COUNT(*) THEN 'PASS — all emails unique'
        ELSE 'FAIL — duplicate emails found'
    END AS uniqueness_check
FROM
    users;


-- Expected results with seed data:
-- ┌────────────────┬─────────────────────────────────────┬────────────┬──────────┐
-- │ Full Name      │ Email                               │ Role       │ Status   │
-- ├────────────────┼─────────────────────────────────────┼────────────┼──────────┤
-- │ Ashwin Mehta   │ ashwin.mehta@shreekrishna.co.in      │ ADMIN      │ ACTIVE   │
-- │ Priya Sharma   │ priya.sharma@shreekrishna.co.in      │ MANAGER    │ ACTIVE   │
-- │ Rahul Joshi    │ rahul.joshi@shreekrishna.co.in       │ ACCOUNTANT │ ACTIVE   │
-- │ Sneha Patil    │ sneha.patil@shreekrishna.co.in       │ STAFF      │ ACTIVE   │
-- │ Vijay Kumar    │ vijay.kumar@shreekrishna.co.in       │ STAFF      │ INACTIVE │
-- └────────────────┴─────────────────────────────────────┴────────────┴──────────┘
