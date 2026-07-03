# Integration Notes: Invoicing Module

This document outlines the interfaces and integration pathways between the Invoicing Module, Company Module, and Inventory Module.

---

## 1. Company Module Integration (Ashwin's)

The Invoicing Module depends heavily on the Company Module's tables for baseline company details, access control, and expenses.

```
┌─────────────────────────────────────────────────────────────┐
│                       Company Module                        │
│                                                             │
│   ┌───────────────┐        ┌───────────────┐                │
│   │    company    │        │     users     │                │
│   └───────┬───────┘        └───────────────┘                │
└───────────┼─────────────────────────────────────────────────┘
            │
            │ Scope, tax state & GSTIN
            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Invoicing Module                       │
│                                                             │
│   ┌───────────────┐        ┌───────────────┐                │
│   │   customers   │ ─────► │   invoices    │                │
│   └───────────────┘        └───────────────┘                │
└─────────────────────────────────────────────────────────────┘
```

### Invoice Headers
Invoices pull legal details from the `company` table to generate the standard invoice bill:
```sql
SELECT 
    c.company_name, 
    c.gstin AS company_gstin, 
    c.address, 
    c.state AS company_state,
    c.pincode
FROM company c
WHERE c.id = :company_id;
```
This is compared with the customer's state to decide GST splits (CGST/SGST vs IGST).

---

## 2. Inventory Module Integration

The Invoicing Module shares the `products` table and feeds data into the `stock_ledger` table.

```
┌─────────────────────────────────────────────────────────────┐
│                      Invoicing Module                       │
│                                                             │
│                     ┌───────────────┐                       │
│                     │ invoice_items │                       │
│                     └───────┬───────┘                       │
└─────────────────────────────┼───────────────────────────────┘
                              │ References product ID
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Inventory Module                       │
│                                                             │
│   ┌───────────────┐        ┌───────────────┐                │
│   │   products    │        │ stock_ledger  │                │
│   └───────────────┘        └───────▲───────┘                │
└────────────────────────────────────┼────────────────────────┘
                                     │ Inserts SALE transactions
                                     │ (reduces stock)
```

### Stock Deduction upon Finalization
When an invoice is moved from `DRAFT` to `FINALIZED`, the application must record a corresponding stock reduction for **each item** in the invoice:

```sql
INSERT INTO stock_ledger (
    product_id,
    transaction_type,
    reference_type,
    reference_id,
    quantity_change
)
SELECT 
    product_id,
    'SALE',
    'INVOICE',
    :invoice_id,
    -quantity -- Negative value to decrement stock levels
FROM invoice_items
WHERE invoice_id = :invoice_id;
```

### Stock Availability Validation
Prior to finalization, check available stock levels to prevent negative inventory issues:

```sql
SELECT 
    p.id,
    p.product_name,
    COALESCE(SUM(sl.quantity_change), 0) AS current_stock
FROM products p
LEFT JOIN stock_ledger sl ON sl.product_id = p.id
WHERE p.id = :product_id
GROUP BY p.id;
```

---

## 3. Transaction Execution Guidelines

### Converted Quotations
When converting an accepted quotation to an invoice (`POST /quotations/{id}/convert-to-invoice`):
1. Execute a transaction.
2. Read quotation details and line items.
3. Check stock availability for all products.
4. Insert into `invoices` with `quotation_id` linked, setting status to `DRAFT`.
5. Copy line items from `quotation_items` to `invoice_items`.
6. Update quotation status to `CONVERTED`.
7. Commit transaction.

### Finalizing Invoices
When finalizing (`POST /invoices/{id}/finalize`):
1. Execute transaction with `SERIALIZABLE` or lock products `FOR UPDATE` to prevent race conditions on stock.
2. Perform stock checks.
3. Generate sequential `invoice_number`.
4. Update invoice status to `FINALIZED`.
5. Insert rows into `stock_ledger` to deduct stock.
6. Commit transaction.
