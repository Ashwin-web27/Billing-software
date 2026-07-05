-- ============================================================================
-- Migration 008: Create E-Way Bills Table
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Track e-way bills linked to invoices.
--            E-way bills are mandatory for goods transport > ₹50,000.
--            The actual GSP (GST Suvidha Provider) API call is handled
--            by the backend; this table stores the local record.
-- Depends:   001, 002, 006 (extensions, enums, invoices)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS e_way_bills (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id      UUID                NOT NULL,
    ewb_number      VARCHAR(20),
    generated_date  DATE,
    valid_until     DATE,
    status          eway_bill_status    NOT NULL DEFAULT 'PENDING',
    transporter_id  VARCHAR(15),
    transporter_name VARCHAR(255),
    vehicle_number  VARCHAR(20),
    distance_km     NUMERIC(8,2),
    from_state      VARCHAR(100),
    to_state        VARCHAR(100),
    from_pincode    VARCHAR(6),
    to_pincode      VARCHAR(6),
    error_message   TEXT,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_ewb_invoice
        FOREIGN KEY (invoice_id) REFERENCES invoices(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_ewb_distance     CHECK (distance_km IS NULL OR distance_km > 0),
    CONSTRAINT chk_ewb_from_pin     CHECK (from_pincode IS NULL OR from_pincode ~ '^\d{6}$'),
    CONSTRAINT chk_ewb_to_pin       CHECK (to_pincode IS NULL OR to_pincode ~ '^\d{6}$')
);

CREATE INDEX IF NOT EXISTS idx_ewb_invoice_id   ON e_way_bills (invoice_id);
CREATE INDEX IF NOT EXISTS idx_ewb_status       ON e_way_bills (status);
CREATE INDEX IF NOT EXISTS idx_ewb_ewb_number   ON e_way_bills (ewb_number);
CREATE INDEX IF NOT EXISTS idx_ewb_generated    ON e_way_bills (generated_date);

CREATE TRIGGER trg_ewb_updated_at
    BEFORE UPDATE ON e_way_bills
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

COMMIT;
