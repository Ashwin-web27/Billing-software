# Billing & Inventory Software API — Database Layer

A production-ready, fully compliant PostgreSQL database layer for Indian SME businesses. Covers Quotations, Invoicing, Purchase Orders, Inventory, Expense Tracking, GST Compliance, E-Way Bills, and WhatsApp notification delivery tracking.

---

## 1. Modules Overview

This repository is split into three core modules, each managing a specific functional area of the system:

```
                            ┌─────────────────────────────────┐
                            │      Company Module (Ashwin)     │
                            │   company, users, vendors,      │
                            │           expenses              │
                            └────────────────┬────────────────┘
                                             │
                                             ├──────────────────────────────┐
                                             ▼                              ▼
                            ┌─────────────────────────────────┐   ┌─────────────────────────────────┐
                            │    Inventory Module (You)       │   │     Invoicing Module (Rohit)    │
                            │ products, purchase_orders,      │   │ customers, quotations, invoices, │
                            │    po_items, stock_ledger       │   │ payments, e_way_bills, tax_rates│
                            └─────────────────────────────────┘   └─────────────────────────────────┘
```

### Module Breakdown

| Module | Location | Owner | Tables | Key Focus Areas |
|---|---|---|---|---|
| **Company Module** | [/company-module](file:///c:/Users/rohit/OneDrive/Scans/Desktop/Billing%20Software/billingsoftware/company-module) | Ashwin | `company`, `users`, `vendors`, `expenses` | Core registration, PAN/GSTIN validation, user roles, approval workflows |
| **Inventory Module**| [/inventory-module](file:///c:/Users/rohit/OneDrive/Scans/Desktop/Billing%20Software/billingsoftware/inventory-module) | You | `products`, `purchase_orders`, `po_items`, `stock_ledger` | Product catalog, HSN tracking, PO lifecycles, signed-quantity ledger |
| **Invoicing Module**| [/invoicing-module](file:///c:/Users/rohit/OneDrive/Scans/Desktop/Billing%20Software/billingsoftware/invoicing-module) | Rohit | `customers`, `quotations`, `invoices`, `payments`, `e_way_bills`, `tax_rates`, `whatsapp_notifications` | Customer database, sequential invoicing, GST splits, payments, transport compliance |

---

## 2. Indian GST Compliance Features

* **Intra vs Inter-State splits**: Automatic CGST+SGST (same state) or IGST (different states) calculations based on company and customer/vendor states.
* **HSN/SAC Summaries**: Track total sales grouped by HSN/SAC numbers for simplified GSTR filing.
* **Preservation of Historical Rates**: Standard GST tax rates are snapshotted in PO and Invoice line items, preventing historical report changes if product master tax rates are edited.
* **E-Way Bills**: Validate pincodes, transporters, and vehicle numbers for consignments exceeding legal thresholds.

---

## 3. Database Setup Instructions

To deploy the entire multi-module database at once, go to the merged setup folder:

```bash
cd billingsoftware/merged-schema
```

Follow the instruction guide in [/merged-schema/README.md](file:///c:/Users/rohit/OneDrive/Scans/Desktop/Billing%20Software/billingsoftware/merged-schema/README.md) to set up and seed all 22 tables.
