-- ============================================================================
-- Migration 003: Create Products Table
-- ============================================================================
-- Purpose: Master product catalogue for the Inventory Module
-- Dependencies: 001_create_extensions.sql (uuid-ossp, citext)
-- ============================================================================
-- Execution: psql -d your_database -f 003_create_products.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Helper: Auto-update updated_at timestamp
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Table: products
-- ---------------------------------------------------------------------------
CREATE TABLE products (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Identification
    sku             CITEXT          NOT NULL,
    barcode         CITEXT,
    product_name    VARCHAR(255)    NOT NULL,

    -- Indian Tax Classification
    hsn_sac_code    VARCHAR(10)     NOT NULL,       -- HSN (goods) or SAC (services) code
    gst_rate        NUMERIC(5,2)    NOT NULL,       -- e.g. 5.00, 12.00, 18.00, 28.00

    -- Pricing (INR)
    cost_price      NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    selling_price   NUMERIC(12,2)   NOT NULL DEFAULT 0.00,

    -- Inventory Control
    reorder_level   INTEGER         NOT NULL DEFAULT 0,
    unit_of_measure VARCHAR(20)     NOT NULL DEFAULT 'PCS',  -- PCS, KG, LTR, MTR, BOX, etc.

    -- Timestamps
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT uq_products_sku          UNIQUE (sku),
    CONSTRAINT uq_products_barcode      UNIQUE (barcode),
    CONSTRAINT chk_products_gst_rate    CHECK (gst_rate >= 0 AND gst_rate <= 100),
    CONSTRAINT chk_products_cost_price  CHECK (cost_price >= 0),
    CONSTRAINT chk_products_sell_price  CHECK (selling_price >= 0),
    CONSTRAINT chk_products_reorder     CHECK (reorder_level >= 0)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_products_hsn_sac_code  ON products (hsn_sac_code);
CREATE INDEX idx_products_gst_rate      ON products (gst_rate);
CREATE INDEX idx_products_product_name  ON products USING gin (product_name gin_trgm_ops);

-- Note: The trigram index (gin_trgm_ops) above requires pg_trgm extension.
-- If pg_trgm is not available, replace with a standard B-tree index:
--   CREATE INDEX idx_products_product_name ON products (product_name);

-- ---------------------------------------------------------------------------
-- Trigger: auto-update updated_at on row modification
-- ---------------------------------------------------------------------------
CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE products IS 'Master product catalogue with Indian GST compliance fields';
COMMENT ON COLUMN products.sku IS 'Stock Keeping Unit — unique, case-insensitive identifier';
COMMENT ON COLUMN products.barcode IS 'EAN/UPC barcode — unique, case-insensitive';
COMMENT ON COLUMN products.hsn_sac_code IS 'Harmonized System Nomenclature (goods) or Service Accounting Code (services)';
COMMENT ON COLUMN products.gst_rate IS 'Applicable GST rate percentage (0, 5, 12, 18, or 28)';
COMMENT ON COLUMN products.cost_price IS 'Purchase cost per unit in INR (exclusive of GST)';
COMMENT ON COLUMN products.selling_price IS 'Selling price per unit in INR (exclusive of GST)';
COMMENT ON COLUMN products.reorder_level IS 'Minimum stock level below which a reorder is suggested';
COMMENT ON COLUMN products.unit_of_measure IS 'Unit: PCS, KG, LTR, MTR, BOX, PACK, SET, PAIR, DZN, etc.';

COMMIT;
