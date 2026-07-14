-- ============================================================================
-- Test Query 02: Low Stock Products
-- ============================================================================
-- Purpose: Identify products whose current stock has fallen at or below
--          their reorder level — i.e. products that need to be reordered.
-- ============================================================================

SELECT
    p.id                AS product_id,
    p.sku,
    p.product_name,
    p.unit_of_measure,
    p.reorder_level,
    COALESCE(stock.current_stock, 0) AS current_stock,
    p.reorder_level - COALESCE(stock.current_stock, 0) AS deficit
FROM
    products p
LEFT JOIN (
    SELECT
        product_id,
        SUM(quantity_change) AS current_stock
    FROM
        stock_ledger
    GROUP BY
        product_id
) stock ON stock.product_id = p.id
WHERE
    COALESCE(stock.current_stock, 0) <= p.reorder_level
ORDER BY
    deficit DESC,
    p.product_name;


-- Expected results with seed data:
-- Products with current_stock <= reorder_level will appear.
-- Products with no stock ledger entries (current_stock = 0) that have
-- reorder_level > 0 will also appear (never stocked / not yet purchased).
