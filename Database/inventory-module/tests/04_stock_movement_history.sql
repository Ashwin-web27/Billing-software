-- ============================================================================
-- Test Query 04: Stock Movement History
-- ============================================================================
-- Purpose: View chronological stock movement history for auditing,
--          filterable by product, date range, and transaction type.
-- ============================================================================

-- Full stock movement history (all products)
SELECT
    sl.created_at,
    p.sku,
    p.product_name,
    sl.transaction_type::TEXT    AS txn_type,
    sl.reference_type::TEXT      AS ref_type,
    sl.reference_id,
    sl.quantity_change,
    SUM(sl.quantity_change) OVER (
        PARTITION BY sl.product_id
        ORDER BY sl.created_at, sl.id
    ) AS running_balance
FROM
    stock_ledger sl
JOIN
    products p ON p.id = sl.product_id
ORDER BY
    sl.created_at,
    p.product_name;


-- Stock movement for a SPECIFIC product (running balance)
-- Replace the SKU as needed
SELECT
    sl.created_at,
    sl.transaction_type::TEXT    AS txn_type,
    sl.reference_type::TEXT      AS ref_type,
    sl.quantity_change,
    SUM(sl.quantity_change) OVER (
        ORDER BY sl.created_at, sl.id
    ) AS running_balance
FROM
    stock_ledger sl
JOIN
    products p ON p.id = sl.product_id
WHERE
    p.sku = 'SKU-PAPER-A4-500'
ORDER BY
    sl.created_at;


-- Stock movements within a DATE RANGE
-- Replace the dates as needed
SELECT
    sl.created_at,
    p.sku,
    p.product_name,
    sl.transaction_type::TEXT    AS txn_type,
    sl.quantity_change
FROM
    stock_ledger sl
JOIN
    products p ON p.id = sl.product_id
WHERE
    sl.created_at >= '2026-06-10 00:00:00+05:30'
    AND sl.created_at < '2026-06-20 00:00:00+05:30'
ORDER BY
    sl.created_at;


-- Stock movements by TRANSACTION TYPE
SELECT
    sl.created_at,
    p.sku,
    p.product_name,
    sl.quantity_change,
    sl.reference_type::TEXT      AS ref_type,
    sl.reference_id
FROM
    stock_ledger sl
JOIN
    products p ON p.id = sl.product_id
WHERE
    sl.transaction_type = 'DAMAGE'
ORDER BY
    sl.created_at DESC;
