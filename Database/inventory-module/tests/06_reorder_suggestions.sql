-- ============================================================================
-- Test Query 06: Reorder Suggestions
-- ============================================================================
-- Purpose: Generate a list of products that need to be reordered,
--          with suggested order quantities based on reorder level and
--          historical purchase data.
-- ============================================================================

-- Products below reorder level with suggested reorder quantity
-- The suggestion is: (reorder_level × 2) - current_stock
-- This provides a buffer above the minimum to avoid frequent reorders.
SELECT
    p.id                AS product_id,
    p.sku,
    p.product_name,
    p.unit_of_measure,
    p.reorder_level,
    COALESCE(stock.current_stock, 0) AS current_stock,
    p.reorder_level - COALESCE(stock.current_stock, 0) AS deficit,
    GREATEST(
        (p.reorder_level * 2) - COALESCE(stock.current_stock, 0),
        1
    ) AS suggested_order_qty,
    p.cost_price,
    GREATEST(
        (p.reorder_level * 2) - COALESCE(stock.current_stock, 0),
        1
    ) * p.cost_price AS estimated_order_cost,
    last_po.last_vendor_name,
    last_po.last_po_date,
    last_po.last_unit_price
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
-- Subquery: last purchase details for each product
LEFT JOIN LATERAL (
    SELECT
        v.vendor_name   AS last_vendor_name,
        po.po_date      AS last_po_date,
        poi.unit_price  AS last_unit_price
    FROM
        po_items poi
    JOIN purchase_orders po ON po.id = poi.purchase_order_id
    JOIN vendors v ON v.id = po.vendor_id
    WHERE
        poi.product_id = p.id
        AND po.status NOT IN ('CANCELLED')
    ORDER BY
        po.po_date DESC
    LIMIT 1
) last_po ON TRUE
WHERE
    COALESCE(stock.current_stock, 0) <= p.reorder_level
    AND p.reorder_level > 0
ORDER BY
    deficit DESC,
    estimated_order_cost DESC;


-- Summary: Total estimated cost to restock all low-stock products
SELECT
    COUNT(*)                AS products_to_reorder,
    SUM(
        GREATEST(
            (p.reorder_level * 2) - COALESCE(stock.current_stock, 0),
            1
        )
    ) AS total_units_to_order,
    SUM(
        GREATEST(
            (p.reorder_level * 2) - COALESCE(stock.current_stock, 0),
            1
        ) * p.cost_price
    ) AS total_estimated_cost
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
    AND p.reorder_level > 0;
