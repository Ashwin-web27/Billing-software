-- ============================================================================
-- Migration 002: Create Enum Types for Invoicing Module
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Define all status and category enums used by invoicing tables.
-- Depends:   None
-- ============================================================================

BEGIN;

-- ------------------------------------
-- Quotation Status
-- ------------------------------------
-- Lifecycle: DRAFT → SENT → ACCEPTED → CONVERTED (to invoice)
--                        └→ EXPIRED (past validity date)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'quotation_status') THEN
        CREATE TYPE quotation_status AS ENUM (
            'DRAFT',
            'SENT',
            'ACCEPTED',
            'CONVERTED',
            'EXPIRED'
        );
    END IF;
END
$$;

-- ------------------------------------
-- Invoice Status
-- ------------------------------------
-- Lifecycle: DRAFT → FINALIZED → PAID / PARTIALLY_PAID / OVERDUE
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
        CREATE TYPE invoice_status AS ENUM (
            'DRAFT',
            'FINALIZED',
            'PAID',
            'PARTIALLY_PAID',
            'OVERDUE'
        );
    END IF;
END
$$;

-- ------------------------------------
-- Payment Method
-- ------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM (
            'CASH',
            'BANK_TRANSFER',
            'UPI',
            'CHEQUE',
            'OTHER'
        );
    END IF;
END
$$;

-- ------------------------------------
-- E-Way Bill Status
-- ------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'eway_bill_status') THEN
        CREATE TYPE eway_bill_status AS ENUM (
            'PENDING',
            'GENERATED',
            'CANCELLED',
            'EXPIRED'
        );
    END IF;
END
$$;

-- ------------------------------------
-- WhatsApp Message Status
-- ------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'whatsapp_message_status') THEN
        CREATE TYPE whatsapp_message_status AS ENUM (
            'QUEUED',
            'SENT',
            'DELIVERED',
            'READ',
            'FAILED'
        );
    END IF;
END
$$;

COMMIT;
