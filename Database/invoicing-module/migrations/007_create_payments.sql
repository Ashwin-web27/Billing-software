-- ============================================================================
-- Migration 007: Create Payments Table
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Record full or partial payments against invoices.
--            Supports multiple payment methods per the API spec.
-- Depends:   001, 002, 006 (extensions, enums, invoices)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS payments (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id          UUID            NOT NULL,
    amount              NUMERIC(14,2)   NOT NULL,
    payment_date        DATE            NOT NULL DEFAULT CURRENT_DATE,
    method              payment_method  NOT NULL,
    reference_number    VARCHAR(100),
    notes               TEXT,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_payments_invoice
        FOREIGN KEY (invoice_id) REFERENCES invoices(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_payments_amount CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice_id      ON payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_payment_date    ON payments (payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_method          ON payments (method);

COMMIT;
