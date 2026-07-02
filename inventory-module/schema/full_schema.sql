-- ============================================================================
-- Full Schema: Inventory Module — Combined DDL
-- ============================================================================
-- This file is the COMBINED equivalent of running all migrations (001–006)
-- in sequence. Use this for one-shot database setup on a fresh instance.
--
-- For incremental setup, run the individual migration files instead.
-- ============================================================================
-- Execution: psql -d your_database -f full_schema.sql
-- ============================================================================

BEGIN;

-- ===========================
-- 1. Extensions
-- ===========================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";


-- ===========================
-- 2. Enum Types
-- ===========================
CREATE TYPE po_status AS ENUM (
    'DRAFT',
    'SENT',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'CANCELLED'
);

CREATE TYPE stock_transaction_type AS ENUM (
    'PURCHASE',
    'SALE',
    'RETURN',
    'DAMAGE',
    'ADJUSTMENT',
    'OPENING_STOCK'
);

CREATE TYPE stock_reference_type AS ENUM (
    'PURCHASE_ORDER',
    'INVOICE',
    'STOCK_ADJUSTMENT',
    'SALES_RETURN',
    'PURCHASE_RETURN'
);


-- ===========================
-- 3. Helper Functions
-- ===========================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ===========================
-- 4. Products
-- ===========================
CREATE TABLE products (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku             CITEXT          NOT NULL,
    barcode         CITEXT,
    product_name    VARCHAR(255)    NOT NULL,
    hsn_sac_code    VARCHAR(10)     NOT NULL,
    gst_rate        NUMERIC(5,2)    NOT NULL,
    cost_price      NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    selling_price   NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    reorder_level   INTEGER         NOT NULL DEFAULT 0,
    unit_of_measure VARCHAR(20)     NOT NULL DEFAULT 'PCS',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_products_sku          UNIQUE (sku),
    CONSTRAINT uq_products_barcode      UNIQUE (barcode),
    CONSTRAINT chk_products_gst_rate    CHECK (gst_rate >= 0 AND gst_rate <= 100),
    CONSTRAINT chk_products_cost_price  CHECK (cost_price >= 0),
    CONSTRAINT chk_products_sell_price  CHECK (selling_price >= 0),
    CONSTRAINT chk_products_reorder     CHECK (reorder_level >= 0)
);

CREATE INDEX idx_products_hsn_sac_code  ON products (hsn_sac_code);
CREATE INDEX idx_products_gst_rate      ON products (gst_rate);

CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ===========================
-- 5. Purchase Orders
-- ===========================
CREATE TABLE purchase_orders (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_id       UUID            NOT NULL,
    po_number       VARCHAR(50)     NOT NULL,
    po_date         DATE            NOT NULL DEFAULT CURRENT_DATE,
    status          po_status       NOT NULL DEFAULT 'DRAFT',
    subtotal        NUMERIC(14,2)   NOT NULL DEFAULT 0.00,
    cgst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,
    sgst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,
    igst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,
    total_amount    NUMERIC(14,2)   NOT NULL DEFAULT 0.00,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_po_number             UNIQUE (po_number),
    CONSTRAINT chk_po_subtotal          CHECK (subtotal >= 0),
    CONSTRAINT chk_po_cgst              CHECK (cgst >= 0),
    CONSTRAINT chk_po_sgst              CHECK (sgst >= 0),
    CONSTRAINT chk_po_igst              CHECK (igst >= 0),
    CONSTRAINT chk_po_total_amount      CHECK (total_amount >= 0)

    -- UNCOMMENT AFTER vendors TABLE IS CREATED:
    -- , CONSTRAINT fk_po_vendor FOREIGN KEY (vendor_id)
    --       REFERENCES vendors(id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX idx_po_vendor_id   ON purchase_orders (vendor_id);
CREATE INDEX idx_po_po_date     ON purchase_orders (po_date);
CREATE INDEX idx_po_status      ON purchase_orders (status);


-- ===========================
-- 6. PO Items
-- ===========================
CREATE TABLE po_items (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_order_id   UUID            NOT NULL,
    product_id          UUID            NOT NULL,
    quantity            INTEGER         NOT NULL,
    unit_price          NUMERIC(12,2)   NOT NULL,
    gst_rate_snapshot   NUMERIC(5,2)    NOT NULL,
    tax_amount          NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    line_total          NUMERIC(14,2)   NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_poi_purchase_order
        FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_poi_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_poi_quantity         CHECK (quantity > 0),
    CONSTRAINT chk_poi_unit_price       CHECK (unit_price >= 0),
    CONSTRAINT chk_poi_gst_snapshot     CHECK (gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100),
    CONSTRAINT chk_poi_tax_amount       CHECK (tax_amount >= 0),
    CONSTRAINT chk_poi_line_total       CHECK (line_total >= 0)
);

CREATE INDEX idx_poi_po_product     ON po_items (purchase_order_id, product_id);
CREATE INDEX idx_poi_purchase_order ON po_items (purchase_order_id);
CREATE INDEX idx_poi_product        ON po_items (product_id);


-- ===========================
-- 7. Stock Ledger
-- ===========================
CREATE TABLE stock_ledger (
    id                  UUID                    PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id          UUID                    NOT NULL,
    transaction_type    stock_transaction_type  NOT NULL,
    reference_type      stock_reference_type    NOT NULL,
    reference_id        UUID,
    quantity_change     INTEGER                 NOT NULL,
    created_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_sl_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_sl_quantity_nonzero CHECK (quantity_change <> 0)
);

CREATE INDEX idx_sl_product_id       ON stock_ledger (product_id);
CREATE INDEX idx_sl_reference        ON stock_ledger (reference_type, reference_id);
CREATE INDEX idx_sl_created_at       ON stock_ledger (created_at);
CREATE INDEX idx_sl_transaction_type ON stock_ledger (transaction_type);
CREATE INDEX idx_sl_product_time     ON stock_ledger (product_id, created_at);


COMMIT;
