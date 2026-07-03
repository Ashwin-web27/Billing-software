-- ============================================================================
-- Migration 009: Create WhatsApp Notifications Table
-- ============================================================================
-- Module:    Invoicing Module
-- Purpose:   Track WhatsApp message delivery using Meta Business API.
--            Stores template messages sent for invoices, quotations, etc.
-- Depends:   001, 002 (extensions, enums), Company Module (company table)
-- ============================================================================

BEGIN;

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
