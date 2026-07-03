-- ============================================================================
-- Migration 006: Create Expenses Table
-- ============================================================================
-- Purpose: Track business expenses with vendor reference, categorisation,
--          and approval workflow for Indian SME expense management.
-- Dependencies:
--   001_create_extensions.sql  (uuid-ossp)
--   002_create_enums.sql       (expense_status, expense_category)
--   003_create_company.sql     (company table)
--   005_create_vendors.sql     (vendors table)
-- ============================================================================
-- Execution: psql -d your_database -f 006_create_expenses.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Table: expenses
-- ---------------------------------------------------------------------------
CREATE TABLE expenses (
    id              UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Company Reference
    company_id      UUID                NOT NULL,

    -- Vendor Reference (optional — not all expenses are vendor-linked)
    vendor_id       UUID,

    -- Expense Classification
    category        expense_category    NOT NULL,
    description     TEXT                NOT NULL,

    -- Amounts (INR)
    amount          NUMERIC(14,2)       NOT NULL,           -- Total expense amount
    gst_amount      NUMERIC(14,2)       NOT NULL DEFAULT 0.00,  -- GST paid (for input credit)

    -- Expense Date & Status
    expense_date    DATE                NOT NULL DEFAULT CURRENT_DATE,
    status          expense_status      NOT NULL DEFAULT 'DRAFT',

    -- Reference / Invoice
    reference_number VARCHAR(100),                           -- Vendor invoice/bill number

    -- Foreign Keys
    CONSTRAINT fk_expenses_company
        FOREIGN KEY (company_id)
        REFERENCES company(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_expenses_vendor
        FOREIGN KEY (vendor_id)
        REFERENCES vendors(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,         -- If vendor is removed, expense remains but vendor reference is cleared

    -- Check Constraints
    CONSTRAINT chk_expenses_amount      CHECK (amount >= 0),
    CONSTRAINT chk_expenses_gst_amount  CHECK (gst_amount >= 0)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_expenses_company_id    ON expenses (company_id);
CREATE INDEX idx_expenses_vendor_id     ON expenses (vendor_id);
CREATE INDEX idx_expenses_category      ON expenses (category);
CREATE INDEX idx_expenses_status        ON expenses (status);
CREATE INDEX idx_expenses_expense_date  ON expenses (expense_date);

-- Composite: company + date for per-company expense reports
CREATE INDEX idx_expenses_company_date  ON expenses (company_id, expense_date);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------
COMMENT ON TABLE expenses IS 'Business expenses with approval workflow and optional vendor linkage';
COMMENT ON COLUMN expenses.company_id IS 'FK → company(id) — the company incurring this expense';
COMMENT ON COLUMN expenses.vendor_id IS 'FK → vendors(id) — optional vendor associated with this expense';
COMMENT ON COLUMN expenses.category IS 'Expense category: RENT, UTILITIES, SALARIES, TRAVEL, etc.';
COMMENT ON COLUMN expenses.amount IS 'Total expense amount in INR';
COMMENT ON COLUMN expenses.gst_amount IS 'GST paid on this expense — used for input tax credit claims';
COMMENT ON COLUMN expenses.expense_date IS 'Date the expense was incurred';
COMMENT ON COLUMN expenses.status IS 'Approval status: DRAFT → SUBMITTED → APPROVED/REJECTED → PAID';
COMMENT ON COLUMN expenses.reference_number IS 'Vendor invoice or bill number for cross-reference';

COMMIT;
