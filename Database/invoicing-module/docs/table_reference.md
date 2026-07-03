# Table Reference: Invoicing Module

This document outlines the detailed table structures, schemas, and columns created as part of the Invoicing Module.

---

## Entity Relationship Summary

The Invoicing Module connects to the core `company` and `products` tables:

```
                  ┌───────────────┐
                  │    company    │ (Company Module)
                  └───────┬───────┘
                          │ 1
                          ├───────────────────────────────┐
                          │ 1..*                          │ 1..*
                  ┌───────▼───────┐               ┌───────▼──────────────┐
                  │   customers   │               │ whatsapp_notifications│
                  └───────┬───────┘               └──────────────────────┘
                          │ 1
                          ├───────────────────────┐
                          │ 1..*                  │ 1..*
                  ┌───────▼───────┐       ┌───────▼───────┐
                  │  quotations   │       │   invoices    │
                  └───────┬───────┘       └───────┬───────┘
                          │ 1                     │ 1
                  ┌───────▼───────┐       ┌───────▼───────┐
                  │quotation_items│       │ invoice_items │
                  └───────────────┘       └───────┬───────┘
                                                  │ 1
                                  ┌───────────────┼───────────────┐
                                  │ 1..*          │ 1..*          │ 1 (optional)
                          ┌───────▼───────┐┌──────▼───────┐┌──────▼───────┐
                          │   payments    ││ stock_ledger ││  e_way_bills │
                          └───────────────┘└──────────────┘└──────────────┘
```

---

## Tables

### 1. `tax_rates`
Stores configurable Goods and Services Tax (GST) rates associated with a company.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `company_id` | UUID | FOREIGN KEY → `company(id)` | Associated company |
| `rate_name` | VARCHAR(100) | NOT NULL | Descriptive name (e.g., 'GST 18%') |
| `rate_percentage` | NUMERIC(5,2) | NOT NULL, CHECK (>= 0 AND <= 100) | Tax rate percentage |
| `hsn_sac_code` | VARCHAR(10) | NULL | Optional HSN/SAC code linkage |
| `description` | TEXT | NULL | Additional details |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Active status |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 2. `customers`
Stores client and customer details including billing addresses and GSTIN identifiers.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `company_id` | UUID | FOREIGN KEY → `company(id)` | Owner company |
| `customer_name` | VARCHAR(255) | NOT NULL | Customer legal name |
| `gstin` | VARCHAR(15) | CHECK (NULL OR 15 chars) | Customer GSTIN number |
| `pan` | VARCHAR(10) | CHECK (NULL OR 10 chars) | Customer PAN number |
| `contact_person` | VARCHAR(255) | NULL | Contact person name |
| `email` | CITEXT | UNIQUE, email regex validation | Contact email address |
| `phone` | VARCHAR(15) | NULL | Contact phone number |
| `billing_address`| TEXT | NOT NULL | Invoice billing address |
| `shipping_address`|TEXT | NULL | Delivery shipping address |
| `city` | VARCHAR(100) | NULL | City |
| `state` | VARCHAR(100) | NOT NULL | State (used for IGST vs CGST/SGST evaluation) |
| `pincode` | VARCHAR(6) | CHECK (NULL OR 6 digits) | Postal code |
| `credit_limit` | NUMERIC(14,2) | DEFAULT 0.00, CHECK (>= 0) | Maximum allowed unpaid credit |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 3. `quotations`
Stores estimates/quotations sent to customers.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `company_id` | UUID | FOREIGN KEY → `company(id)` | Associated company |
| `customer_id` | UUID | FOREIGN KEY → `customers(id)` | Target customer |
| `quote_number` | VARCHAR(50) | UNIQUE, NOT NULL | Sequential number for quote |
| `quote_date` | DATE | NOT NULL, DEFAULT `CURRENT_DATE` | Date of quotation |
| `valid_until` | DATE | NULL | Date after which quote expires |
| `status` | ENUM `quotation_status` | DEFAULT 'DRAFT' | DRAFT, SENT, ACCEPTED, CONVERTED, EXPIRED |
| `subtotal` | NUMERIC(14,2) | CHECK (>= 0) | Cumulative tax-free total |
| `cgst` | NUMERIC(14,2) | CHECK (>= 0) | Central GST total |
| `sgst` | NUMERIC(14,2) | CHECK (>= 0) | State GST total |
| `igst` | NUMERIC(14,2) | CHECK (>= 0) | Integrated GST total |
| `discount` | NUMERIC(14,2) | CHECK (>= 0) | Value of discounts applied |
| `total_amount` | NUMERIC(14,2) | CHECK (>= 0) | Total amount payable (Subtotal + Taxes - Discount) |
| `notes` | TEXT | NULL | Additional text notes |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 4. `quotation_items`
Stores quotation line items.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `quotation_id` | UUID | FOREIGN KEY → `quotations(id)` ON DELETE CASCADE | Associated quotation |
| `product_id` | UUID | FOREIGN KEY → `products(id)` | Referenced product |
| `quantity` | NUMERIC(12,3) | CHECK (> 0) | Quantity quoted |
| `unit_price` | NUMERIC(12,2) | CHECK (>= 0) | Quoted price per unit |
| `gst_rate_snapshot` | NUMERIC(5,2)| CHECK (>= 0 AND <= 100) | Snapshotted GST rate (saves historical rates) |
| `tax_amount` | NUMERIC(12,2) | CHECK (>= 0) | Computed GST amount |
| `line_total` | NUMERIC(14,2) | CHECK (>= 0) | Total line amount |

---

### 5. `invoices`
Stores finalized sales invoices.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `company_id` | UUID | FOREIGN KEY → `company(id)` | Associated company |
| `customer_id` | UUID | FOREIGN KEY → `customers(id)` | Billed customer |
| `quotation_id` | UUID | FOREIGN KEY → `quotations(id)` ON DELETE SET NULL | Source quotation |
| `invoice_number` | VARCHAR(50) | UNIQUE, NOT NULL | Sequential invoice reference number |
| `invoice_date` | DATE | NOT NULL, DEFAULT `CURRENT_DATE` | Date of invoice |
| `due_date` | DATE | NULL | Payment due date |
| `status` | ENUM `invoice_status` | DEFAULT 'DRAFT' | DRAFT, FINALIZED, PAID, PARTIALLY_PAID, OVERDUE |
| `subtotal` | NUMERIC(14,2) | CHECK (>= 0) | Cumulative tax-free total |
| `cgst` | NUMERIC(14,2) | CHECK (>= 0) | Central GST total |
| `sgst` | NUMERIC(14,2) | CHECK (>= 0) | State GST total |
| `igst` | NUMERIC(14,2) | CHECK (>= 0) | Integrated GST total |
| `discount` | NUMERIC(14,2) | CHECK (>= 0) | Value of discounts applied |
| `total_amount` | NUMERIC(14,2) | CHECK (>= 0) | Net invoice total |
| `amount_paid` | NUMERIC(14,2) | CHECK (>= 0) | Cumulative payments received |
| `balance_due` | NUMERIC(14,2) | CHECK (>= 0) | Remaining unpaid amount |
| `place_of_supply`| VARCHAR(100) | NULL | State of delivery (determines GST type) |
| `notes` | TEXT | NULL | Additional text notes |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 6. `invoice_items`
Stores invoice line items.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `invoice_id` | UUID | FOREIGN KEY → `invoices(id)` ON DELETE CASCADE | Associated invoice |
| `product_id` | UUID | FOREIGN KEY → `products(id)` | Referenced product |
| `quantity` | NUMERIC(12,3) | CHECK (> 0) | Quantity billed |
| `unit_price` | NUMERIC(12,2) | CHECK (>= 0) | Sold price per unit |
| `gst_rate_snapshot` | NUMERIC(5,2)| CHECK (>= 0 AND <= 100) | Snapshotted GST rate (saves historical rates) |
| `tax_amount` | NUMERIC(12,2) | CHECK (>= 0) | Computed GST amount |
| `line_total` | NUMERIC(14,2) | CHECK (>= 0) | Total line amount |

---

### 7. `payments`
Tracks payments recorded against a finalized invoice.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `invoice_id` | UUID | FOREIGN KEY → `invoices(id)` | Associated invoice |
| `amount` | NUMERIC(14,2) | CHECK (> 0) | Payment amount |
| `payment_date` | DATE | NOT NULL, DEFAULT `CURRENT_DATE` | Date payment was recorded |
| `method` | ENUM `payment_method` | NOT NULL | CASH, BANK_TRANSFER, UPI, CHEQUE, OTHER |
| `reference_number` | VARCHAR(100)| NULL | Transaction reference (UTR, Cheque No, UPI transaction ID) |
| `notes` | TEXT | NULL | Payment comments |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 8. `e_way_bills`
Stores e-way bills generated for high-value inter-state transportations.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `invoice_id` | UUID | FOREIGN KEY → `invoices(id)` | Associated invoice |
| `ewb_number` | VARCHAR(20) | NULL | 12-digit E-Way Bill Number |
| `generated_date` | DATE | NULL | Generation date |
| `valid_until` | DATE | NULL | Validity end date |
| `status` | ENUM `eway_bill_status`| DEFAULT 'PENDING' | PENDING, GENERATED, CANCELLED, EXPIRED |
| `transporter_id` | VARCHAR(15) | NULL | Transporter GSTIN or Transporter ID |
| `transporter_name`| VARCHAR(255)| NULL | Transporter agency name |
| `vehicle_number` | VARCHAR(20) | NULL | Shipping vehicle registration number |
| `distance_km` | NUMERIC(8,2) | CHECK (> 0) | Approximate distance of transport |
| `from_state` | VARCHAR(100) | NULL | Source state |
| `to_state` | VARCHAR(100) | NULL | Target destination state |
| `from_pincode` | VARCHAR(6) | CHECK (NULL OR 6 digits) | Source pincode |
| `to_pincode` | VARCHAR(6) | CHECK (NULL OR 6 digits) | Target pincode |
| `error_message` | TEXT | NULL | API error report from GSP integration |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |

---

### 9. `whatsapp_notifications`
Tracks delivery status of automated messages to customers.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY, DEFAULT `uuid_generate_v4()` | Unique identifier |
| `company_id` | UUID | FOREIGN KEY → `company(id)` | Owner company |
| `recipient_phone` | VARCHAR(15) | NOT NULL | Phone number (with country code) |
| `template_name` | VARCHAR(100) | NOT NULL | Registered Meta WhatsApp template |
| `parameters` | JSONB | DEFAULT '{}' | Values substituted into the template variables |
| `status` | ENUM `whatsapp_message_status`| DEFAULT 'QUEUED' | QUEUED, SENT, DELIVERED, READ, FAILED |
| `reference_type` | VARCHAR(50) | NULL | Linked table type (e.g., 'INVOICE', 'QUOTATION') |
| `reference_id` | UUID | NULL | Linked record ID |
| `error_message` | TEXT | NULL | Meta API delivery failure reasons |
| `sent_at` | TIMESTAMPTZ | NULL | Timestamp of transmission from server |
| `delivered_at` | TIMESTAMPTZ | NULL | Timestamp of delivery receipt on mobile |
| `read_at` | TIMESTAMPTZ | NULL | Timestamp of read receipt |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT `NOW()` | Audit timestamp |
