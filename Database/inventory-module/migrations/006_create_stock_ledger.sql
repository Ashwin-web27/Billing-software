-- ============================================================================
-- Migration 006: Create Stock Ledger Table
-- ============================================================================
-- Purpose: Immutable audit log of every stock movement for each product
-- Dependencies:
--   001_create_extensions.sql  (uuid-ossp)
--   002_create_enums.sql       (stock_transaction_type, stock_reference_type)
--   003_create_products.sql    (products table)
-- ============================================================================
-- Execution: psql -d your_database -f 006_create_stock_ledger.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: stock_ledger
-- ---------------------------------------------------------------------------
-- The stock_ledger is an APPEND-ONLY audit trail. Each row records a single
-- stock movement event. Current stock for a product is derived by:
--   SELECT SUM(quantity_change) FROM stock_ledger WHERE product_id = ?
--
-- quantity_change is a SIGNED integer:
--   +ve → stock increase (PURCHASE, RETURN, OPENING_STOCK, positive ADJUSTMENT)
--   -ve → stock decrease (SALE, DAMAGE, negative ADJUSTMENT)
-- ---------------------------------------------------------------------------
CREATE TABLE stock_ledger (
    id                  UUID                    PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Product Reference
    product_id          UUID                    NOT NULL,

    -- Transaction Classification
    transaction_type    stock_transaction_type  NOT NULL,
    reference_type      stock_reference_type    NOT NULL,
    reference_id        UUID,                   -- Nullable: points to PO, Invoice, or adjustment record

    -- Stock Movement
    quantity_change     INTEGER                 NOT NULL,   -- Signed: +ve = in, -ve = out

    -- Audit Timestamp
    created_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),

    -- Foreign Keys
    CONSTRAINT fk_sl_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,         -- Prevent deletion of products with stock history

    -- Check Constraints
    CONSTRAINT chk_sl_quantity_nonzero CHECK (quantity_change <> 0)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
-- Primary lookup: stock by product
CREATE INDEX idx_sl_product_id      ON stock_ledger (product_id);

-- Cross-reference: find ledger entries for a specific source document
CREATE INDEX idx_sl_reference       ON stock_ledger (reference_type, reference_id);

-- Time-range queries: stock movement history
CREATE INDEX idx_sl_created_at      ON stock_ledger (created_at);

-- Filter by transaction type
CREATE INDEX idx_sl_transaction_type ON stock_ledger (transaction_type);

-- Composite: product + time for per-product movement history
CREATE INDEX idx_sl_product_time    ON stock_ledger (product_id, created_at);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE stock_ledger IS 'Immutable, append-only audit log of all stock movements';
COMMENT ON COLUMN stock_ledger.product_id IS 'FK → products(id) — the product affected';
COMMENT ON COLUMN stock_ledger.transaction_type IS 'Reason for the stock movement (PURCHASE, SALE, RETURN, etc.)';
COMMENT ON COLUMN stock_ledger.reference_type IS 'Type of source document (PURCHASE_ORDER, INVOICE, etc.)';
COMMENT ON COLUMN stock_ledger.reference_id IS 'UUID of the source document (PO, Invoice, Adjustment record)';
COMMENT ON COLUMN stock_ledger.quantity_change IS 'Signed qty: positive = stock in, negative = stock out';
COMMENT ON COLUMN stock_ledger.created_at IS 'Timestamp when this stock movement was recorded';

COMMIT;
