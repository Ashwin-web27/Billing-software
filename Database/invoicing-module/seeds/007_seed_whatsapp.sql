-- ============================================================================
-- Seed: WhatsApp Notifications
-- ============================================================================
-- 5 notification records in various delivery states.
-- ============================================================================

INSERT INTO whatsapp_notifications (id, company_id, recipient_phone, template_name, parameters, status,
    reference_type, reference_id, error_message, sent_at, delivered_at, read_at)
VALUES
    -- Notification 1: Invoice sent — DELIVERED
    ('wa1a2b3c-d5e6-4f7a-8b9c-0d1e2f3a4b01',
     'c0000000-0000-0000-0000-000000000001',
     '+919820001001', 'invoice_ready',
     '{"invoice_number": "INV-2026-002", "amount": "₹5,600.00", "customer_name": "Mehta Trading Co."}',
     'DELIVERED', 'INVOICE', 'i2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     NULL,
     '2026-06-20 10:30:00+05:30', '2026-06-20 10:30:05+05:30', NULL),

    -- Notification 2: Payment reminder — READ
    ('wa2a3b4c-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     'c0000000-0000-0000-0000-000000000001',
     '+919820001007', 'payment_reminder',
     '{"invoice_number": "INV-2026-004", "amount": "₹26,904.00", "due_date": "15-Jun-2026"}',
     'READ', 'INVOICE', 'i4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     NULL,
     '2026-06-16 09:00:00+05:30', '2026-06-16 09:00:03+05:30', '2026-06-16 09:15:00+05:30'),

    -- Notification 3: Quotation sent — SENT (not yet delivered)
    ('wa3a4b5c-d7e8-4f9a-0b1c-2d3e4f5a6b03',
     'c0000000-0000-0000-0000-000000000001',
     '+919820001004', 'quotation_shared',
     '{"quote_number": "QT-2026-002", "amount": "₹171,750.50", "valid_until": "18-Jul-2026"}',
     'SENT', 'QUOTATION', 'q2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b02',
     NULL,
     '2026-06-18 14:00:00+05:30', NULL, NULL),

    -- Notification 4: Payment confirmation — DELIVERED
    ('wa4a5b6c-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     'c0000000-0000-0000-0000-000000000001',
     '+919820001008', 'payment_confirmation',
     '{"invoice_number": "INV-2026-006", "amount_paid": "₹2,360.00", "payment_method": "UPI"}',
     'DELIVERED', 'PAYMENT', 'p4a5b6c7-d8e9-4f0a-1b2c-3d4e5f6a7b04',
     NULL,
     '2026-06-08 16:45:00+05:30', '2026-06-08 16:45:04+05:30', NULL),

    -- Notification 5: Failed delivery
    ('wa5a6b7c-d9e0-4f1a-2b3c-4d5e6f7a8b05',
     'c0000000-0000-0000-0000-000000000001',
     '+919820009999', 'invoice_ready',
     '{"invoice_number": "INV-2026-005", "amount": "₹21,040.00"}',
     'FAILED', 'INVOICE', 'i5a6b7c8-d9e0-4f1a-2b3c-4d5e6f7a8b05',
     'WhatsApp Business API Error: recipient phone not registered on WhatsApp',
     NULL, NULL, NULL);
