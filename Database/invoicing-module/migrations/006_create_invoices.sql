-- ============================================================================
-- Migration 006: Create Invoices & Invoice Items Tables
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Sales invoice management with GST compliance.
--            - Sequential invoice numbering (locked on finalize)
--            - CGST+SGST for intra-state, IGST for inter-state
--            - Optional link to source quotation
--            - Balance tracking (amount_paid, balance_due)
-- Depends:   001, 002, 004, 005 (extensions, enums, customers, quotations),
--            Inventory Module (products table)
-- ============================================================================

BEGIN;

-- ------------------------------------
-- Invoices Table
-- ------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID                NOT NULL,
    customer_id     UUID                NOT NULL,
    quotation_id    UUID,
    invoice_number  VARCHAR(50)         NOT NULL,
    invoice_date    DATE                NOT NULL DEFAULT CURRENT_DATE,
    due_date        DATE,
    status          invoice_status      NOT NULL DEFAULT 'DRAFT',
    subtotal        NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    cgst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    sgst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    igst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    discount        NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    total_amount    NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    amount_paid     NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    balance_due     NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    place_of_supply VARCHAR(100),
    notes           TEXT,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_invoices_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_invoices_customer
        FOREIGN KEY (customer_id) REFERENCES customers(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_invoices_quotation
        FOREIGN KEY (quotation_id) REFERENCES quotations(id)
        ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT uq_invoice_number        UNIQUE (invoice_number),
    CONSTRAINT chk_invoices_subtotal    CHECK (subtotal >= 0),
    CONSTRAINT chk_invoices_cgst        CHECK (cgst >= 0),
    CONSTRAINT chk_invoices_sgst        CHECK (sgst >= 0),
    CONSTRAINT chk_invoices_igst        CHECK (igst >= 0),
    CONSTRAINT chk_invoices_discount    CHECK (discount >= 0),
    CONSTRAINT chk_invoices_total       CHECK (total_amount >= 0),
    CONSTRAINT chk_invoices_amount_paid CHECK (amount_paid >= 0),
    CONSTRAINT chk_invoices_balance_due CHECK (balance_due >= 0)
);

CREATE INDEX IF NOT EXISTS idx_invoices_company_id      ON invoices (company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id     ON invoices (customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_quotation_id    ON invoices (quotation_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status          ON invoices (status);
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_date    ON invoices (invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_number  ON invoices (invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date        ON invoices (due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_company_date    ON invoices (company_id, invoice_date);

CREATE TRIGGER trg_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ------------------------------------
-- Invoice Items Table
-- ------------------------------------
CREATE TABLE IF NOT EXISTS invoice_items (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id          UUID            NOT NULL,
    product_id          UUID            NOT NULL,
    quantity            NUMERIC(12,3)   NOT NULL,
    unit_price          NUMERIC(12,2)   NOT NULL,
    gst_rate_snapshot   NUMERIC(5,2)    NOT NULL,
    tax_amount          NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    line_total          NUMERIC(14,2)   NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_ii_invoice
        FOREIGN KEY (invoice_id) REFERENCES invoices(id)
        ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_ii_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_ii_quantity          CHECK (quantity > 0),
    CONSTRAINT chk_ii_unit_price       CHECK (unit_price >= 0),
    CONSTRAINT chk_ii_gst_snapshot     CHECK (gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100),
    CONSTRAINT chk_ii_tax_amount       CHECK (tax_amount >= 0),
    CONSTRAINT chk_ii_line_total       CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ii_invoice_id        ON invoice_items (invoice_id);
CREATE INDEX IF NOT EXISTS idx_ii_product_id        ON invoice_items (product_id);
CREATE INDEX IF NOT EXISTS idx_ii_invoice_product   ON invoice_items (invoice_id, product_id);

COMMIT;
