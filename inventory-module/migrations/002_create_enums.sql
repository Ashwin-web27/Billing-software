-- ============================================================================
-- Migration 002: Create Custom ENUM Types
-- ============================================================================
-- Purpose: Define enum types used across the Inventory Module
--   - po_status              : Lifecycle states for Purchase Orders
--   - stock_transaction_type : Reason codes for stock movements
--   - stock_reference_type   : Source document types linked to stock entries
-- ============================================================================
-- Execution: psql -d your_database -f 002_create_enums.sql
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Purchase Order Status
-- ---------------------------------------------------------------------------
-- DRAFT              → PO created but not yet sent to vendor
-- SENT               → PO dispatched to vendor, awaiting goods
-- PARTIALLY_RECEIVED → Some items received, others pending
-- RECEIVED           → All items received and verified
-- CANCELLED          → PO cancelled (no goods expected)
-- ---------------------------------------------------------------------------
CREATE TYPE po_status AS ENUM (
    'DRAFT',
    'SENT',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'CANCELLED'
);

-- ---------------------------------------------------------------------------
-- Stock Transaction Type
-- ---------------------------------------------------------------------------
-- PURCHASE      → Goods received from a vendor (increases stock)
-- SALE          → Goods sold to a customer (decreases stock)
-- RETURN        → Goods returned by a customer (increases stock)
-- DAMAGE        → Goods damaged/written off (decreases stock)
-- ADJUSTMENT    → Manual inventory correction (+/-)
-- OPENING_STOCK → Initial stock entry when onboarding a product
-- ---------------------------------------------------------------------------
CREATE TYPE stock_transaction_type AS ENUM (
    'PURCHASE',
    'SALE',
    'RETURN',
    'DAMAGE',
    'ADJUSTMENT',
    'OPENING_STOCK'
);

-- ---------------------------------------------------------------------------
-- Stock Reference Type
-- ---------------------------------------------------------------------------
-- Identifies the source document that triggered a stock ledger entry.
-- ---------------------------------------------------------------------------
CREATE TYPE stock_reference_type AS ENUM (
    'PURCHASE_ORDER',
    'INVOICE',
    'STOCK_ADJUSTMENT',
    'SALES_RETURN',
    'PURCHASE_RETURN'
);

COMMIT;
