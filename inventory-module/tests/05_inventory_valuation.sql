-- ============================================================================
-- Test Query 05: Inventory Valuation
-- ============================================================================
-- Purpose: Calculate the total value of current inventory using cost price.
--          Useful for balance sheet reporting and insurance purposes.
-- ============================================================================

-- Per-product inventory valuation (cost price × current stock)
SELECT
    p.id                AS product_id,
    p.sku,
    p.product_name,
    p.unit_of_measure,
    p.cost_price,
    COALESCE(stock.current_stock, 0)                        AS current_stock,
    COALESCE(stock.current_stock, 0) * p.cost_price         AS stock_value_at_cost,
    p.selling_price,
    COALESCE(stock.current_stock, 0) * p.selling_price      AS stock_value_at_selling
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
    COALESCE(stock.current_stock, 0) > 0
ORDER BY
    stock_value_at_cost DESC;


-- Total inventory valuation (summary)
SELECT
    COUNT(*)                                                 AS products_in_stock,
    SUM(COALESCE(stock.current_stock, 0))                    AS total_units,
    SUM(COALESCE(stock.current_stock, 0) * p.cost_price)     AS total_value_at_cost,
    SUM(COALESCE(stock.current_stock, 0) * p.selling_price)  AS total_value_at_selling,
    SUM(COALESCE(stock.current_stock, 0) * p.selling_price)
        - SUM(COALESCE(stock.current_stock, 0) * p.cost_price) AS potential_margin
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
    COALESCE(stock.current_stock, 0) > 0;


-- Inventory valuation by GST rate slab
SELECT
    p.gst_rate                                               AS gst_slab,
    COUNT(*)                                                 AS product_count,
    SUM(COALESCE(stock.current_stock, 0))                    AS total_units,
    SUM(COALESCE(stock.current_stock, 0) * p.cost_price)     AS value_at_cost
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
    COALESCE(stock.current_stock, 0) > 0
GROUP BY
    p.gst_rate
ORDER BY
    p.gst_rate;
