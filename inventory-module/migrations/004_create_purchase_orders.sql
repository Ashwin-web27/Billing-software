-- ============================================================================
-- Migration 004: Create Purchase Orders Table
-- ============================================================================
-- Purpose: Track purchase orders placed with vendors
-- Dependencies:
--   001_create_extensions.sql (uuid-ossp)
--   002_create_enums.sql      (po_status)
-- ============================================================================
-- Execution: psql -d your_database -f 004_create_purchase_orders.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: purchase_orders
-- ---------------------------------------------------------------------------
CREATE TABLE purchase_orders (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Vendor Reference
    -- NOTE: vendor_id references Ashwin's vendors table.
    -- The FK constraint is commented out until that table is created.
    vendor_id       UUID            NOT NULL,

    -- PO Identification
    po_number       VARCHAR(50)     NOT NULL,
    po_date         DATE            NOT NULL DEFAULT CURRENT_DATE,

    -- Lifecycle Status
    status          po_status       NOT NULL DEFAULT 'DRAFT',

    -- Amounts (INR, exclusive → inclusive breakdown)
    subtotal        NUMERIC(14,2)   NOT NULL DEFAULT 0.00,    -- Sum of line totals before tax
    cgst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,    -- Central GST (intra-state)
    sgst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,    -- State GST (intra-state)
    igst            NUMERIC(14,2)   NOT NULL DEFAULT 0.00,    -- Integrated GST (inter-state)
    total_amount    NUMERIC(14,2)   NOT NULL DEFAULT 0.00,    -- subtotal + taxes

    -- Timestamps
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT uq_po_number             UNIQUE (po_number),
    CONSTRAINT chk_po_subtotal          CHECK (subtotal >= 0),
    CONSTRAINT chk_po_cgst              CHECK (cgst >= 0),
    CONSTRAINT chk_po_sgst              CHECK (sgst >= 0),
    CONSTRAINT chk_po_igst              CHECK (igst >= 0),
    CONSTRAINT chk_po_total_amount      CHECK (total_amount >= 0)

    -- ======================================================================
    -- UNCOMMENT AFTER Ashwin creates the vendors table:
    -- , CONSTRAINT fk_po_vendor FOREIGN KEY (vendor_id)
    --       REFERENCES vendors(id)
    --       ON UPDATE CASCADE
    --       ON DELETE RESTRICT
    -- ======================================================================
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_po_vendor_id   ON purchase_orders (vendor_id);
CREATE INDEX idx_po_po_date     ON purchase_orders (po_date);
CREATE INDEX idx_po_status      ON purchase_orders (status);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE purchase_orders IS 'Purchase orders placed with vendors, with GST tax breakdown';
COMMENT ON COLUMN purchase_orders.vendor_id IS 'FK → vendors(id) — managed by Ashwin';
COMMENT ON COLUMN purchase_orders.po_number IS 'Human-readable PO number (e.g. PO-2026-0001)';
COMMENT ON COLUMN purchase_orders.subtotal IS 'Sum of po_items.line_total before GST';
COMMENT ON COLUMN purchase_orders.cgst IS 'Central GST — applies to intra-state purchases';
COMMENT ON COLUMN purchase_orders.sgst IS 'State GST — applies to intra-state purchases';
COMMENT ON COLUMN purchase_orders.igst IS 'Integrated GST — applies to inter-state purchases';
COMMENT ON COLUMN purchase_orders.total_amount IS 'Grand total = subtotal + CGST + SGST + IGST';

COMMIT;
