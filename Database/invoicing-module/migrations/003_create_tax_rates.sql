-- ============================================================================
-- Migration 003: Create Tax Rates Table
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Configurable GST tax rates for the company.
--            Supports /tax-rates endpoints in the API spec.
-- Depends:   001 (uuid-ossp), Company Module (company table)
-- ============================================================================

BEGIN;

-- ------------------------------------
-- Helper: updated_at trigger function
-- ------------------------------------
-- Idempotent — may already exist from inventory module
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ------------------------------------
-- Tax Rates Table
-- ------------------------------------
CREATE TABLE IF NOT EXISTS tax_rates (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    rate_name       VARCHAR(100)    NOT NULL,
    rate_percentage NUMERIC(5,2)    NOT NULL,
    hsn_sac_code    VARCHAR(10),
    description     TEXT,
    is_active       BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_tax_rates_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT chk_tax_rate_percentage
        CHECK (rate_percentage >= 0 AND rate_percentage <= 100)
);

CREATE INDEX IF NOT EXISTS idx_tax_rates_company_id  ON tax_rates (company_id);
CREATE INDEX IF NOT EXISTS idx_tax_rates_active      ON tax_rates (is_active);
CREATE INDEX IF NOT EXISTS idx_tax_rates_hsn         ON tax_rates (hsn_sac_code);

CREATE TRIGGER trg_tax_rates_updated_at
    BEFORE UPDATE ON tax_rates
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

COMMIT;
