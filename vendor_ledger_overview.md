# Vendor Ledger (Khata) & Vendor Payments — Implementation Overview

> [!TIP]
> **Verdict: The feature is fully implemented.** All modules described in the feature spec exist, are wired up, and follow the Customer Khata design.

---

## Implementation Status Checklist

| Requirement | Status | Location |
|---|---|---|
| `vendor_ledger` table (immutable ledger) | ✅ Done | [models.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_ledger/models.py) |
| `vendor_payments` table | ✅ Done | [models.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_payments/models.py) |
| Alembic migration for both tables | ✅ Done | [migration](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/alembic/versions/a1b2c3d4e5f6_create_vendor_ledger_and_payments.py) |
| Models registered in `__init__.py` | ✅ Done | [__init__.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/db/models/__init__.py#L22-L23) |
| `POST /purchase-orders/{id}/payments` | ✅ Done | [router.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/purchase_orders/router.py#L157-L179) |
| `GET /vendors/{id}/outstanding` (ledger-backed) | ✅ Done | [vendors/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendors/service.py#L74-L84) |
| Vendor Ledger API (`GET /vendor-ledger/vendor/{id}`) | ✅ Done | [router.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_ledger/router.py#L17-L30) |
| Vendor Statement PDF (`GET /vendor-ledger/vendor/{id}/pdf`) | ✅ Done | [router.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_ledger/router.py#L32-L51) |
| PO receive_goods → DEBIT ledger entry | ✅ Done | [purchase_orders/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/purchase_orders/service.py#L327-L341) |
| Vendor Payment → CREDIT ledger entry | ✅ Done | [vendor_payments/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_payments/service.py#L123-L135) |
| Running balance on every ledger row | ✅ Done | [repository.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_ledger/repository.py#L28-L34) |
| Router registered in `main.py` | ✅ Done | [main.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/main.py#L29) |

---

## Architecture Diagram

```mermaid
flowchart TD
    A["Purchase Order — Receive Goods"] -->|"DEBIT (positive)"| B["vendor_ledger"]
    C["Vendor Payment Recorded"] -->|"CREDIT (negative)"| B
    B --> D["running_balance on each row"]
    D --> E["GET /vendors/{id}/outstanding"]
    E -->|"reads closing_balance"| F["Instant Outstanding Lookup"]
    
    C --> G["vendor_payments table"]
    G --> H["POST /purchase-orders/{id}/payments"]
    
    B --> I["GET /vendor-ledger/vendor/{id}"]
    B --> J["GET /vendor-ledger/vendor/{id}/pdf"]
```

---

## Module Breakdown

### 1. Database — `vendor_ledger` table

[models.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_ledger/models.py)

All required fields are present:

| Field | Type | Purpose |
|---|---|---|
| `id` | UUID (uuid7) | Primary key |
| `company_id` | UUID FK → companies | Tenant isolation |
| `vendor_id` | UUID FK → vendors | Vendor reference |
| `entry_type` | String(50) | `purchase_order`, `payment`, `debit_note`, etc. |
| `reference_type` | String(50), nullable | Source document type |
| `reference_id` | UUID, nullable | Source document ID |
| `reference_number` | String(100), nullable | Human-readable reference |
| `amount` | Numeric(15,2) | Positive = DEBIT, Negative = CREDIT |
| `running_balance` | Numeric(15,2) | Running total outstanding |
| `entry_date` | DateTime(tz) | When the event occurred |
| `created_at` | DateTime(tz) | Row creation timestamp |
| `created_by` | UUID FK → users | Audit trail |

Indexed on `company_id`, `vendor_id`, and `entry_date`.

### 2. Database — `vendor_payments` table

[models.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_payments/models.py)

Mirrors the Customer `payments` table with fields: `id`, `company_id`, `purchase_order_id`, `vendor_id`, `payment_date`, `amount`, `payment_method`, `reference_number`, `remarks`, `created_at`, `created_by`.

### 3. Ledger Accounting Convention

Matches the Customer Khata exactly:

| Event | Entry Type | Amount Sign | Effect |
|---|---|---|---|
| PO Goods Received | `purchase_order` | **Positive** (DEBIT) | Increases payable |
| Vendor Payment | `payment` | **Negative** (CREDIT) | Decreases payable |
| Vendor Credit Note | (future) | **Negative** (CREDIT) | Decreases payable |
| Vendor Debit Note | (future) | **Positive** (DEBIT) | Increases payable |

Running balance formula: `new_balance = previous_balance + amount`

### 4. Purchase Order Integration

[purchase_orders/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/purchase_orders/service.py#L327-L341) — `receive_goods()`:

- Calculates **incremental liability** (`new_outstanding - previous_outstanding`)
- Creates a `VendorLedgerService.create_ledger_entry()` with `entry_type="purchase_order"` and positive amount (DEBIT)
- Only posts when `incremental_liability > 0`

### 5. Vendor Payment Flow

[vendor_payments/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendor_payments/service.py#L35-L144) — `create_payment()`:

1. Validates PO exists and isn't draft
2. Validates vendor matches PO vendor
3. Validates amount > 0 and ≤ outstanding
4. Inserts into `vendor_payments`
5. Updates PO `paid_amount` and `remaining_amount`
6. Creates `vendor_ledger` CREDIT entry (negative amount)
7. Commits transaction

### 6. Outstanding Balance Endpoint

[vendors/service.py](file:///c:/Users/hp/Desktop/billing%20clone/billingsoftware/apps/api/app/modules/vendors/service.py#L74-L84) — `get_outstanding()`:

Reads the **closing balance from the vendor ledger** (not from PO sum queries). This is the correct ledger-backed implementation.

### 7. Symmetry with Customer Khata

| Aspect | Customer Khata | Vendor Ledger |
|---|---|---|
| Ledger table | `khata_entries` | `vendor_ledger` |
| Payments table | `payments` | `vendor_payments` |
| Service pattern | `KhataService` | `VendorLedgerService` |
| Static entry creator | ✅ | ✅ `create_ledger_entry()` |
| Running balance | via SUM aggregation | via `running_balance` column |
| PDF statement | ✅ | ✅ |
| Ledger API | `GET /khata/customer/{id}` | `GET /vendor-ledger/vendor/{id}` |
| Outstanding API | `GET /customers/{id}/outstanding` | `GET /vendors/{id}/outstanding` |

---

## Minor Observations

> [!NOTE]
> These are not bugs — just architectural notes for awareness.

1. **Customer Khata model lacks `running_balance`**: The customer `KhataEntry` does not store a `running_balance` column — it computes balances via `SUM` queries. The vendor ledger is actually **more advanced** by storing `running_balance` per row, matching the spec requirement of "no SUM queries required."

2. **Vendor Payment `commit()` in service**: The `VendorPaymentService.create_payment()` calls `self.db.commit()` directly (line 143). The PO `receive_goods()` also calls `self.db.commit()` after the ledger entry. Both are transactional within their own scope.

3. **Future extensibility is built in**: The `entry_type` field is a free-form string, allowing `credit_note`, `debit_note`, `adjustment`, `opening_balance`, etc. without schema changes.

---

## Summary

**The Vendor Ledger (Khata) & Vendor Payments feature is fully implemented** with:
- ✅ Immutable `vendor_ledger` with running balance
- ✅ `vendor_payments` table mirroring customer payments
- ✅ PO receive → DEBIT ledger entry
- ✅ Vendor payment → CREDIT ledger entry
- ✅ `POST /purchase-orders/{id}/payments` endpoint
- ✅ `GET /vendors/{id}/outstanding` backed by ledger
- ✅ Ledger API with date filtering
- ✅ PDF statement generation
- ✅ Alembic migration
- ✅ Full audit trail (`created_by`, `reference_id`, `reference_type`)
