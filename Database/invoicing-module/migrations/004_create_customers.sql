-- ============================================================================
-- Migration 004: Create Customers Table
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Customer master with GST registration details.
--            The customer's state vs company's state determines
--            CGST+SGST (intra-state) or IGST (inter-state).
-- Depends:   001 (uuid-ossp, citext), Company Module (company table)
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS customers (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    customer_name   VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15),
    pan             VARCHAR(10),
    contact_person  VARCHAR(255),
    email           CITEXT,
    phone           VARCHAR(15),
    billing_address TEXT            NOT NULL,
    shipping_address TEXT,
    city            VARCHAR(100),
    state           VARCHAR(100)    NOT NULL,
    pincode         VARCHAR(6),
    credit_limit    NUMERIC(14,2)   DEFAULT 0.00,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_customers_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    -- GSTIN: 15-character alphanumeric (nullable for unregistered buyers)
    CONSTRAINT chk_customers_gstin
        CHECK (gstin IS NULL OR LENGTH(gstin) = 15),

    -- PAN: 10-character alphanumeric
    CONSTRAINT chk_customers_pan
        CHECK (pan IS NULL OR LENGTH(pan) = 10),

    -- Pincode: exactly 6 digits
    CONSTRAINT chk_customers_pincode
        CHECK (pincode IS NULL OR pincode ~ '^\d{6}$'),

    -- Credit limit must be non-negative
    CONSTRAINT chk_customers_credit_limit
        CHECK (credit_limit >= 0)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_customers_company_id     ON customers (company_id);
CREATE INDEX IF NOT EXISTS idx_customers_gstin          ON customers (gstin);
CREATE INDEX IF NOT EXISTS idx_customers_state          ON customers (state);
CREATE INDEX IF NOT EXISTS idx_customers_customer_name  ON customers (customer_name);
CREATE INDEX IF NOT EXISTS idx_customers_email          ON customers (email);

-- Auto-update timestamp
CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

COMMIT;
