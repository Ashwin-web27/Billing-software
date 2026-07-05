-- ============================================================================
-- Full Schema: Invoicing Module — Combined DDL
-- ============================================================================
-- This file is the COMBINED equivalent of running all migrations (001–009)
-- in sequence. Use this for one-shot database setup on a fresh instance.
--
-- PREREQUISITES: Company Module and Inventory Module must be created first
-- (company, vendors, users, products tables must exist).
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
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'quotation_status') THEN
        CREATE TYPE quotation_status AS ENUM (
            'DRAFT', 'SENT', 'ACCEPTED', 'CONVERTED', 'EXPIRED'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
        CREATE TYPE invoice_status AS ENUM (
            'DRAFT', 'FINALIZED', 'PAID', 'PARTIALLY_PAID', 'OVERDUE'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM (
            'CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'OTHER'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'eway_bill_status') THEN
        CREATE TYPE eway_bill_status AS ENUM (
            'PENDING', 'GENERATED', 'CANCELLED', 'EXPIRED'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'whatsapp_message_status') THEN
        CREATE TYPE whatsapp_message_status AS ENUM (
            'QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'
        );
    END IF;
END $$;


-- ===========================
-- 3. Helper Function
-- ===========================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ===========================
-- 4. Tax Rates
-- ===========================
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


-- ===========================
-- 5. Customers
-- ===========================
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
    CONSTRAINT chk_customers_gstin
        CHECK (gstin IS NULL OR LENGTH(gstin) = 15),
    CONSTRAINT chk_customers_pan
        CHECK (pan IS NULL OR LENGTH(pan) = 10),
    CONSTRAINT chk_customers_pincode
        CHECK (pincode IS NULL OR pincode ~ '^\d{6}$'),
    CONSTRAINT chk_customers_credit_limit
        CHECK (credit_limit >= 0)
);

CREATE INDEX IF NOT EXISTS idx_customers_company_id     ON customers (company_id);
CREATE INDEX IF NOT EXISTS idx_customers_gstin          ON customers (gstin);
CREATE INDEX IF NOT EXISTS idx_customers_state          ON customers (state);
CREATE INDEX IF NOT EXISTS idx_customers_customer_name  ON customers (customer_name);
CREATE INDEX IF NOT EXISTS idx_customers_email          ON customers (email);

CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ===========================
-- 6. Quotations
-- ===========================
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


-- ===========================
-- 7. Quotation Items
-- ===========================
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


-- ===========================
-- 8. Invoices
-- ===========================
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


-- ===========================
-- 9. Invoice Items
-- ===========================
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


-- ===========================
-- 10. Payments
-- ===========================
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


-- ===========================
-- 11. E-Way Bills
-- ===========================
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


-- ===========================
-- 12. WhatsApp Notifications
-- ===========================
CREATE TABLE IF NOT EXISTS whatsapp_notifications (
    id              UUID                        PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID                        NOT NULL,
    recipient_phone VARCHAR(15)                 NOT NULL,
    template_name   VARCHAR(100)                NOT NULL,
    parameters      JSONB                       DEFAULT '{}',
    status          whatsapp_message_status     NOT NULL DEFAULT 'QUEUED',
    reference_type  VARCHAR(50),
    reference_id    UUID,
    error_message   TEXT,
    sent_at         TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ                 NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_wa_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_wa_company_id     ON whatsapp_notifications (company_id);
CREATE INDEX IF NOT EXISTS idx_wa_status         ON whatsapp_notifications (status);
CREATE INDEX IF NOT EXISTS idx_wa_reference      ON whatsapp_notifications (reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_wa_recipient      ON whatsapp_notifications (recipient_phone);
CREATE INDEX IF NOT EXISTS idx_wa_created_at     ON whatsapp_notifications (created_at);


COMMIT;
