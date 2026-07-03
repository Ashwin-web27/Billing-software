-- ============================================================================
-- Migration 005: Create Quotations & Quotation Items Tables
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Quotation lifecycle management with line items.
--            Quotations can be converted to invoices via
--            POST /quotations/{id}/convert-to-invoice.
-- Depends:   001, 002, 004 (extensions, enums, customers),
--            Inventory Module (products table)
-- ============================================================================

BEGIN;

-- ------------------------------------
-- Quotations Table
-- ------------------------------------
CREATE TABLE IF NOT EXISTS quotations (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID                NOT NULL,
    customer_id     UUID                NOT NULL,
    quote_number    VARCHAR(50)         NOT NULL,
    quote_date      DATE                NOT NULL DEFAULT CURRENT_DATE,
    valid_until     DATE,
    status          quotation_status    NOT NULL DEFAULT 'DRAFT',
    subtotal        NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    cgst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    sgst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    igst            NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    discount        NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    total_amount    NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    notes           TEXT,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_quotations_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_quotations_customer
        FOREIGN KEY (customer_id) REFERENCES customers(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT uq_quote_number          UNIQUE (quote_number),
    CONSTRAINT chk_quotations_subtotal  CHECK (subtotal >= 0),
    CONSTRAINT chk_quotations_cgst      CHECK (cgst >= 0),
    CONSTRAINT chk_quotations_sgst      CHECK (sgst >= 0),
    CONSTRAINT chk_quotations_igst      CHECK (igst >= 0),
    CONSTRAINT chk_quotations_discount  CHECK (discount >= 0),
    CONSTRAINT chk_quotations_total     CHECK (total_amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_quotations_company_id   ON quotations (company_id);
CREATE INDEX IF NOT EXISTS idx_quotations_customer_id  ON quotations (customer_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status       ON quotations (status);
CREATE INDEX IF NOT EXISTS idx_quotations_quote_date   ON quotations (quote_date);
CREATE INDEX IF NOT EXISTS idx_quotations_quote_number ON quotations (quote_number);

CREATE TRIGGER trg_quotations_updated_at
    BEFORE UPDATE ON quotations
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ------------------------------------
-- Quotation Items Table
-- ------------------------------------
CREATE TABLE IF NOT EXISTS quotation_items (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    quotation_id        UUID            NOT NULL,
    product_id          UUID            NOT NULL,
    quantity            NUMERIC(12,3)   NOT NULL,
    unit_price          NUMERIC(12,2)   NOT NULL,
    gst_rate_snapshot   NUMERIC(5,2)    NOT NULL,
    tax_amount          NUMERIC(12,2)   NOT NULL DEFAULT 0.00,
    line_total          NUMERIC(14,2)   NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_qi_quotation
        FOREIGN KEY (quotation_id) REFERENCES quotations(id)
        ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_qi_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_qi_quantity          CHECK (quantity > 0),
    CONSTRAINT chk_qi_unit_price       CHECK (unit_price >= 0),
    CONSTRAINT chk_qi_gst_snapshot     CHECK (gst_rate_snapshot >= 0 AND gst_rate_snapshot <= 100),
    CONSTRAINT chk_qi_tax_amount       CHECK (tax_amount >= 0),
    CONSTRAINT chk_qi_line_total       CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_qi_quotation_id      ON quotation_items (quotation_id);
CREATE INDEX IF NOT EXISTS idx_qi_product_id        ON quotation_items (product_id);
CREATE INDEX IF NOT EXISTS idx_qi_quotation_product ON quotation_items (quotation_id, product_id);

COMMIT;
