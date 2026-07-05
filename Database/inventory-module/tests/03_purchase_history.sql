-- ============================================================================
-- Test Query 03: Purchase History
-- ============================================================================
-- Purpose: View purchase order history with vendor details, line items,
--          and GST breakdown.
-- ============================================================================

-- Full purchase history with line item details
SELECT
    po.po_number,
    po.po_date,
    po.status::TEXT          AS po_status,
    v.vendor_name,
    v.city                   AS vendor_city,
    p.sku,
    p.product_name,
    poi.quantity,
    poi.unit_price,
    poi.gst_rate_snapshot    AS gst_pct,
    poi.tax_amount,
    poi.line_total,
    po.subtotal              AS po_subtotal,
    po.cgst                  AS po_cgst,
    po.sgst                  AS po_sgst,
    po.igst                  AS po_igst,
    po.total_amount          AS po_total
FROM
    purchase_orders po
JOIN
    vendors v ON v.id = po.vendor_id
JOIN
    po_items poi ON poi.purchase_order_id = po.id
JOIN
    products p ON p.id = poi.product_id
ORDER BY
    po.po_date DESC,
    po.po_number,
    p.product_name;


-- Purchase history summary (aggregated per PO)
SELECT
    po.po_number,
    po.po_date,
    po.status::TEXT          AS po_status,
    v.vendor_name,
    COUNT(poi.id)            AS total_line_items,
    SUM(poi.quantity)        AS total_units,
    po.subtotal,
    po.total_amount
FROM
    purchase_orders po
JOIN
    vendors v ON v.id = po.vendor_id
JOIN
    po_items poi ON poi.purchase_order_id = po.id
GROUP BY
    po.id, po.po_number, po.po_date, po.status, v.vendor_name,
    po.subtotal, po.total_amount
ORDER BY
    po.po_date DESC;


-- Purchase history for a specific product
-- Replace the SKU to filter
SELECT
    po.po_number,
    po.po_date,
    po.status::TEXT      AS po_status,
    v.vendor_name,
    poi.quantity,
    poi.unit_price,
    poi.line_total
FROM
    po_items poi
JOIN
    purchase_orders po ON po.id = poi.purchase_order_id
JOIN
    products p ON p.id = poi.product_id
JOIN
    vendors v ON v.id = po.vendor_id
WHERE
    p.sku = 'SKU-PAPER-A4-500'
ORDER BY
    po.po_date DESC;
