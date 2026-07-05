-- ============================================================================
-- Migration 005: Create PO Items Table
-- ============================================================================
-- Purpose: Line items for each Purchase Order
-- Dependencies:
--   001_create_extensions.sql  (uuid-ossp)
--   003_create_products.sql    (products table)
--   004_create_purchase_orders.sql (purchase_orders table)
-- ============================================================================
-- Execution: psql -d your_database -f 005_create_po_items.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: po_items
-- ---------------------------------------------------------------------------
CREATE TABLE po_items (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Parent Purchase Order
    purchase_order_id   UUID            NOT NULL,

    -- Product Reference
    product_id          UUID            NOT NULL,

    -- Line Item Details
    quantity            INTEGER         NOT NULL,
    unit_price          NUMERIC(12,2)   NOT NULL,          -- Price per unit at time of purchase (INR)
    gst_rate_snapshot   NUMERIC(5,2)    NOT NULL,          -- GST rate frozen at PO creation time
    tax_amount          NUMERIC(12,2)   NOT NULL DEFAULT 0.00,  -- Calculated: (quantity × unit_price × gst_rate / 100)
    line_total          NUMERIC(14,2)   NOT NULL DEFAULT 0.00,  -- Calculated: (quantity × unit_price) + tax_amount

    -- Foreign Keys
    CONSTRAINT fk_poi_purchase_order
        FOREIGN KEY (purchase_order_id)
        REFERENCES purchase_orders(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,          -- Deleting a PO removes its line items

    CONSTRAINT fk_poi_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,         -- Prevent deletion of products that appear in POs

    -- Check Constraints
    CONSTRAINT chk_poi_quantity         CHECK (quantity > 0),
    CONSTRAINT chk_poi_unit_price       CHECK (unit_price >= 0),
    CONSTRAINT chk_poi_gst_snapshot     CHECK (gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100),
    CONSTRAINT chk_poi_tax_amount       CHECK (tax_amount >= 0),
    CONSTRAINT chk_poi_line_total       CHECK (line_total >= 0)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
-- Composite index for fetching all items of a PO efficiently
CREATE INDEX idx_poi_po_product     ON po_items (purchase_order_id, product_id);

-- Individual indexes for joins and lookups
CREATE INDEX idx_poi_purchase_order ON po_items (purchase_order_id);
CREATE INDEX idx_poi_product        ON po_items (product_id);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE po_items IS 'Line items belonging to a Purchase Order';
COMMENT ON COLUMN po_items.purchase_order_id IS 'FK → purchase_orders(id) — parent PO';
COMMENT ON COLUMN po_items.product_id IS 'FK → products(id) — the product being ordered';
COMMENT ON COLUMN po_items.quantity IS 'Number of units ordered (must be > 0)';
COMMENT ON COLUMN po_items.unit_price IS 'Unit price at time of order (INR, ex-GST)';
COMMENT ON COLUMN po_items.gst_rate_snapshot IS 'GST rate captured at PO creation — immune to later rate changes';
COMMENT ON COLUMN po_items.tax_amount IS 'Tax = quantity × unit_price × gst_rate_snapshot / 100';
COMMENT ON COLUMN po_items.line_total IS 'Line total = (quantity × unit_price) + tax_amount';

COMMIT;
