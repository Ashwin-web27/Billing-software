-- ============================================================================
-- Full Merged Schema: Entire Invoicing, Inventory, & Company DDL
-- ============================================================================
-- This file merges all three modules (Company, Inventory, Invoicing)
-- into a single script for easy, one-shot setup of the database.
-- Run this on a fresh database.
--
-- Execution: psql -d your_database -f full_merged_schema.sql
-- ============================================================================

BEGIN;

-- ==========================================
-- 1. EXTENSIONS
-- ==========================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";


-- ==========================================
-- 2. ENUM TYPES
-- ==========================================
-- Company Module Enums
CREATE TYPE user_role AS ENUM (
    'ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF'
);

CREATE TYPE user_status AS ENUM (
    'ACTIVE', 'INACTIVE'
);

CREATE TYPE expense_status AS ENUM (
    'DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID'
);

CREATE TYPE expense_category AS ENUM (
    'RENT', 'UTILITIES', 'SALARIES', 'OFFICE_SUPPLIES', 'TRAVEL',
    'MAINTENANCE', 'PROFESSIONAL_FEES', 'MARKETING', 'INSURANCE', 'MISCELLANEOUS'
);

-- Inventory Module Enums
CREATE TYPE po_status AS ENUM (
    'DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'
);

CREATE TYPE stock_transaction_type AS ENUM (
    'PURCHASE', 'SALE', 'RETURN', 'DAMAGE', 'ADJUSTMENT', 'OPENING_STOCK'
);

CREATE TYPE stock_reference_type AS ENUM (
    'PURCHASE_ORDER', 'INVOICE', 'STOCK_ADJUSTMENT', 'SALES_RETURN', 'PURCHASE_RETURN'
);

-- Invoicing Module Enums
CREATE TYPE quotation_status AS ENUM (
    'DRAFT', 'SENT', 'ACCEPTED', 'CONVERTED', 'EXPIRED'
);

CREATE TYPE invoice_status AS ENUM (
    'DRAFT', 'FINALIZED', 'PAID', 'PARTIALLY_PAID', 'OVERDUE'
);

CREATE TYPE payment_method AS ENUM (
    'CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'OTHER'
);

CREATE TYPE eway_bill_status AS ENUM (
    'PENDING', 'GENERATED', 'CANCELLED', 'EXPIRED'
);

CREATE TYPE whatsapp_message_status AS ENUM (
    'QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'
);


-- ==========================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ==========================================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ==========================================
-- 4. COMPANY & USER MANAGEMENT (Company Module)
-- ==========================================
CREATE TABLE company (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name    VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15)     NOT NULL,
    pan             VARCHAR(10)     NOT NULL,
    address         TEXT            NOT NULL,
    city            VARCHAR(100)    NOT NULL,
    state           VARCHAR(100)    NOT NULL,
    pincode         VARCHAR(6)      NOT NULL,
    phone           VARCHAR(15)     NOT NULL,
    email           CITEXT          NOT NULL,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_company_gstin     UNIQUE (gstin),
    CONSTRAINT uq_company_pan       UNIQUE (pan),
    CONSTRAINT uq_company_email     UNIQUE (email),
    CONSTRAINT chk_company_gstin    CHECK (LENGTH(gstin) = 15),
    CONSTRAINT chk_company_pan      CHECK (LENGTH(pan) = 10),
    CONSTRAINT chk_company_pincode  CHECK (pincode ~ '^\d{6}$')
);

CREATE INDEX idx_company_state ON company (state);

CREATE TRIGGER trg_company_updated_at
    BEFORE UPDATE ON company
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE users (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    full_name       VARCHAR(255)    NOT NULL,
    email           CITEXT          NOT NULL,
    phone           VARCHAR(15),
    password_hash   VARCHAR(255)    NOT NULL,
    role            user_role       NOT NULL DEFAULT 'STAFF',
    status          user_status     NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_users_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_users_email       UNIQUE (email),
    CONSTRAINT chk_users_email      CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_users_company_id ON users (company_id);
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_status ON users (status);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE vendors (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID            NOT NULL,
    vendor_name     VARCHAR(255)    NOT NULL,
    gstin           VARCHAR(15),
    pan             VARCHAR(10),
    contact_person  VARCHAR(255),
    email           CITEXT,
    phone           VARCHAR(15),
    address         TEXT,
    city            VARCHAR(100),
    state           VARCHAR(100),
    pincode         VARCHAR(6),
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_vendors_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_vendors_gstin    CHECK (gstin IS NULL OR LENGTH(gstin) = 15),
    CONSTRAINT chk_vendors_pan      CHECK (pan IS NULL OR LENGTH(pan) = 10),
    CONSTRAINT chk_vendors_pincode  CHECK (pincode IS NULL OR pincode ~ '^\d{6}$')
);

CREATE INDEX idx_vendors_company_id ON vendors (company_id);
CREATE INDEX idx_vendors_gstin ON vendors (gstin);
CREATE INDEX idx_vendors_state ON vendors (state);
CREATE INDEX idx_vendors_vendor_name ON vendors (vendor_name);

CREATE TRIGGER trg_vendors_updated_at
    BEFORE UPDATE ON vendors
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE expenses (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID                NOT NULL,
    vendor_id       UUID,
    category        expense_category    NOT NULL,
    description     TEXT                NOT NULL,
    amount          NUMERIC(14,2)       NOT NULL,
    gst_amount      NUMERIC(14,2)       NOT NULL DEFAULT 0.00,
    expense_date    DATE                NOT NULL DEFAULT CURRENT_DATE,
    status          expense_status      NOT NULL DEFAULT 'DRAFT',
    reference_number VARCHAR(100),
    receipt_url     TEXT,
    created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_expenses_company
        FOREIGN KEY (company_id) REFERENCES company(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_expenses_vendor
        FOREIGN KEY (vendor_id) REFERENCES vendors(id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT chk_expenses_amount      CHECK (amount >= 0),
    CONSTRAINT chk_expenses_gst_amount  CHECK (gst_amount >= 0)
);

CREATE INDEX idx_expenses_company_id ON expenses (company_id);
CREATE INDEX idx_expenses_vendor_id ON expenses (vendor_id);
CREATE INDEX idx_expenses_category ON expenses (category);
CREATE INDEX idx_expenses_status ON expenses (status);
CREATE INDEX idx_expenses_expense_date ON expenses (expense_date);
CREATE INDEX idx_expenses_company_date ON expenses (company_id, expense_date);

CREATE TRIGGER trg_expenses_updated_at
    BEFORE UPDATE ON expenses
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


-- ==========================================
-- 5. PRODUCT & CATALOGUE (Inventory Module)
-- ==========================================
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

CREATE INDEX idx_products_hsn_sac_code ON products (hsn_sac_code);
CREATE INDEX idx_products_gst_rate ON products (gst_rate);

CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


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
    CONSTRAINT fk_po_vendor
        FOREIGN KEY (vendor_id) REFERENCES vendors(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_po_subtotal          CHECK (subtotal >= 0),
    CONSTRAINT chk_po_cgst              CHECK (cgst >= 0),
    CONSTRAINT chk_po_sgst              CHECK (sgst >= 0),
    CONSTRAINT chk_po_igst              CHECK (igst >= 0),
    CONSTRAINT chk_po_total_amount      CHECK (total_amount >= 0)
);

CREATE INDEX idx_po_vendor_id ON purchase_orders (vendor_id);
CREATE INDEX idx_po_po_date ON purchase_orders (po_date);
CREATE INDEX idx_po_status ON purchase_orders (status);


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

CREATE INDEX idx_poi_po_product ON po_items (purchase_order_id, product_id);
CREATE INDEX idx_poi_purchase_order ON po_items (purchase_order_id);
CREATE INDEX idx_poi_product ON po_items (product_id);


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

CREATE INDEX idx_sl_product_id ON stock_ledger (product_id);
CREATE INDEX idx_sl_reference ON stock_ledger (reference_type, reference_id);
CREATE INDEX idx_sl_created_at ON stock_ledger (created_at);
CREATE INDEX idx_sl_transaction_type ON stock_ledger (transaction_type);
CREATE INDEX idx_sl_product_time ON stock_ledger (product_id, created_at);


-- ==========================================
-- 6. SALES & CUSTOMERS (Invoicing Module)
-- ==========================================
CREATE TABLE tax_rates (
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

CREATE INDEX idx_tax_rates_company_id ON tax_rates (company_id);
CREATE INDEX idx_tax_rates_active ON tax_rates (is_active);
CREATE INDEX idx_tax_rates_hsn ON tax_rates (hsn_sac_code);

CREATE TRIGGER trg_tax_rates_updated_at
    BEFORE UPDATE ON tax_rates
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE customers (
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

CREATE INDEX idx_customers_company_id ON customers (company_id);
CREATE INDEX idx_customers_gstin ON customers (gstin);
CREATE INDEX idx_customers_state ON customers (state);
CREATE INDEX idx_customers_customer_name ON customers (customer_name);
CREATE INDEX idx_customers_email ON customers (email);

CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE quotations (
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

CREATE INDEX idx_quotations_company_id ON quotations (company_id);
CREATE INDEX idx_quotations_customer_id ON quotations (customer_id);
CREATE INDEX idx_quotations_status ON quotations (status);
CREATE INDEX idx_quotations_quote_date ON quotations (quote_date);
CREATE INDEX idx_quotations_quote_number ON quotations (quote_number);

CREATE TRIGGER trg_quotations_updated_at
    BEFORE UPDATE ON quotations
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE quotation_items (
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

CREATE INDEX idx_qi_quotation_id ON quotation_items (quotation_id);
CREATE INDEX idx_qi_product_id ON quotation_items (product_id);
CREATE INDEX idx_qi_quotation_product ON quotation_items (quotation_id, product_id);


CREATE TABLE invoices (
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

CREATE INDEX idx_invoices_company_id ON invoices (company_id);
CREATE INDEX idx_invoices_customer_id ON invoices (customer_id);
CREATE INDEX idx_invoices_quotation_id ON invoices (quotation_id);
CREATE INDEX idx_invoices_status ON invoices (status);
CREATE INDEX idx_invoices_invoice_date ON invoices (invoice_date);
CREATE INDEX idx_invoices_invoice_number ON invoices (invoice_number);
CREATE INDEX idx_invoices_due_date ON invoices (due_date);
CREATE INDEX idx_invoices_company_date ON invoices (company_id, invoice_date);

CREATE TRIGGER trg_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE invoice_items (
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

CREATE INDEX idx_ii_invoice_id ON invoice_items (invoice_id);
CREATE INDEX idx_ii_product_id ON invoice_items (product_id);
CREATE INDEX idx_ii_invoice_product ON invoice_items (invoice_id, product_id);


CREATE TABLE payments (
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

CREATE INDEX idx_payments_invoice_id ON payments (invoice_id);
CREATE INDEX idx_payments_payment_date ON payments (payment_date);
CREATE INDEX idx_payments_method ON payments (method);


CREATE TABLE e_way_bills (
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

CREATE INDEX idx_ewb_invoice_id ON e_way_bills (invoice_id);
CREATE INDEX idx_ewb_status ON e_way_bills (status);
CREATE INDEX idx_ewb_ewb_number ON e_way_bills (ewb_number);
CREATE INDEX idx_ewb_generated ON e_way_bills (generated_date);

CREATE TRIGGER trg_ewb_updated_at
    BEFORE UPDATE ON e_way_bills
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();


CREATE TABLE whatsapp_notifications (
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

CREATE INDEX idx_wa_company_id ON whatsapp_notifications (company_id);
CREATE INDEX idx_wa_status ON whatsapp_notifications (status);
CREATE INDEX idx_wa_reference ON whatsapp_notifications (reference_type, reference_id);
CREATE INDEX idx_wa_recipient ON whatsapp_notifications (recipient_phone);
CREATE INDEX idx_wa_created_at ON whatsapp_notifications (created_at);

COMMIT;
