# Business Logic — Company Module

## 1. Company Entity

### Single-Tenant Design

The `company` table holds a single record representing the SME operating the system. All other tables (`users`, `vendors`, `expenses`) reference this record via `company_id`.

### Indian Compliance Fields

| Field | Format | Purpose |
|-------|--------|---------|
| GSTIN | `NNAAAAAAAAAAAZNZ` (15 chars) | GST Identification Number — mandatory for registered businesses |
| PAN | `AAAAA9999A` (10 chars) | Permanent Account Number — used for income tax and TDS |
| Pincode | `^\d{6}$` | 6-digit postal code used by India Post |

### GSTIN Format Breakdown

```
27  AABCS  1234  A  1  Z  5
│   │      │     │  │  │  │
│   │      │     │  │  │  └── Check digit
│   │      │     │  │  └──── Default 'Z'
│   │      │     │  └─────── Entity number (1-9, A-Z)
│   │      │     └────────── PAN's 10th character
│   │      └──────────────── PAN digits (positions 6-9)
│   └─────────────────────── PAN letters (positions 3-7 from PAN)
└─────────────────────────── State code (27 = Maharashtra)
```

### State Code Examples

| Code | State |
|------|-------|
| 07 | Delhi |
| 24 | Gujarat |
| 27 | Maharashtra |
| 29 | Karnataka |
| 33 | Tamil Nadu |
| 36 | Telangana |

---

## 2. User Management

### Role Hierarchy

```mermaid
graph TD
    A["ADMIN"] --> B["MANAGER"]
    B --> C["ACCOUNTANT"]
    C --> D["STAFF"]
```

| Role | Company Settings | Manage Users | Approve Expenses | Create Expenses | View Reports |
|------|:---:|:---:|:---:|:---:|:---:|
| ADMIN | ✅ | ✅ | ✅ | ✅ | ✅ |
| MANAGER | ❌ | ❌ | ✅ | ✅ | ✅ |
| ACCOUNTANT | ❌ | ❌ | ❌ | ✅ | ✅ |
| STAFF | ❌ | ❌ | ❌ | ✅ | Own only |

### User Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : Account Created
    ACTIVE --> INACTIVE : Admin Deactivates
    INACTIVE --> ACTIVE : Admin Reactivates
```

### Business Rules

1. **Email as Login** — each user logs in with their unique email address
2. **Password Storage** — passwords are stored as bcrypt/argon2 hashes, never in plaintext
3. **Soft Delete** — deactivating a user sets `status = 'INACTIVE'` instead of deleting the row
4. **Company Binding** — every user belongs to exactly one company
5. **At least one ADMIN** — the system should always have at least one active ADMIN user

---

## 3. Vendor Management

### Vendor Types

| Type | GSTIN | GST Treatment |
|------|-------|---------------|
| **Registered Dealer** | Present (15 chars) | Eligible for Input Tax Credit |
| **Unregistered Dealer** | NULL | Reverse Charge may apply (RCM) |

### Intra-State vs Inter-State Determination

The `vendors.state` is compared against `company.state` to determine GST treatment:

```
IF vendor.state = company.state THEN
    → Intra-State: CGST + SGST (each = GST Rate ÷ 2)
ELSE
    → Inter-State: IGST (= Full GST Rate)
```

**Example** (Company in Maharashtra):

| Vendor State | GST Treatment | On ₹10,000 at 18% |
|-------------|---------------|-------------------|
| Maharashtra | CGST ₹900 + SGST ₹900 | Total: ₹11,800 |
| Delhi | IGST ₹1,800 | Total: ₹11,800 |

### Vendor–Purchase Order Link

The vendors table is referenced by the Inventory Module's `purchase_orders.vendor_id`. When merging modules:

1. The Inventory Module's stub vendors table must be dropped
2. The FK constraint on `purchase_orders` must be enabled
3. Seed vendor UUIDs must match across modules

---

## 4. Expense Approval Workflow

### Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Expense Logged
    DRAFT --> SUBMITTED : User Submits
    SUBMITTED --> APPROVED : Manager Approves
    SUBMITTED --> REJECTED : Manager Rejects
    APPROVED --> PAID : Payment Processed
    REJECTED --> DRAFT : User Revises
    REJECTED --> [*] : Abandoned
    PAID --> [*] : Complete
```

### Status Transitions

| From | To | Who | Action |
|------|----|-----|--------|
| — | DRAFT | Any User | Logs an expense |
| DRAFT | SUBMITTED | Any User | Submits for approval |
| SUBMITTED | APPROVED | Manager/Admin | Approves the expense |
| SUBMITTED | REJECTED | Manager/Admin | Rejects with reason |
| APPROVED | PAID | Accountant/Admin | Marks as paid |
| REJECTED | DRAFT | Original User | Revises and resubmits |

### Business Rules

1. **DRAFT expenses** are editable — users can modify amount, category, description
2. **SUBMITTED expenses** are locked — no changes until approved/rejected
3. **REJECTED expenses** can be revised and resubmitted (status returns to DRAFT)
4. **PAID expenses** are immutable — they represent completed financial transactions
5. **Vendor linkage is optional** — internal expenses (salaries, rent) may not have a vendor

---

## 5. Expense Categories

### Category Descriptions

| Category | Typical Use | GST Input Credit |
|----------|-------------|:---:|
| RENT | Office/warehouse rent | ✅ (if landlord is registered) |
| UTILITIES | Electricity, water, internet, phone | ✅ |
| SALARIES | Employee salaries and wages | ❌ (not a supply) |
| OFFICE_SUPPLIES | Stationery, consumables | ✅ |
| TRAVEL | Business travel, fuel, tolls | ✅ (with conditions) |
| MAINTENANCE | Repairs, AMC contracts | ✅ |
| PROFESSIONAL_FEES | Legal, CA, consultant fees | ✅ |
| MARKETING | Advertising, promotions | ✅ |
| INSURANCE | Business insurance premiums | ✅ |
| MISCELLANEOUS | Other uncategorised | Depends on nature |

---

## 6. GST Input Tax Credit

### What is Input Tax Credit (ITC)?

GST paid on business expenses can be claimed as credit against GST collected on sales. The `expenses.gst_amount` field tracks the GST paid for each expense, enabling ITC computation.

### ITC Eligibility Rules

1. Expense must be for **business purposes** only
2. Vendor must be **GST registered** (GSTIN present)
3. Valid **tax invoice** must be available (`reference_number`)
4. Expense must be in **PAID** or **APPROVED** status
5. ITC is **not available** on:
   - Salaries (not a supply under GST)
   - Food and beverages (blocked credit)
   - Personal expenses

### ITC Calculation Query

```sql
SELECT
    SUM(gst_amount) AS total_claimable_itc
FROM
    expenses
WHERE
    company_id = :company_id
    AND status IN ('APPROVED', 'PAID')
    AND gst_amount > 0
    AND category NOT IN ('SALARIES');
```

---

## 7. Indian Compliance Notes

### TDS (Tax Deducted at Source)

For certain expense categories, the company may need to deduct TDS before making payment:

| Payment Type | TDS Section | Rate |
|-------------|-------------|------|
| Professional Fees | 194J | 10% |
| Rent | 194I | 10% |
| Contractor Payments | 194C | 1-2% |

> **Note**: TDS computation is outside the scope of this module but should be considered during the payment workflow.

### Financial Year

India follows an **April–March** financial year:
- FY 2025-26: April 1, 2025 – March 31, 2026
- FY 2026-27: April 1, 2026 – March 31, 2027

GST returns and ITC claims are filed on a **monthly/quarterly** basis depending on turnover.
