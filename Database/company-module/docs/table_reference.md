# Table Reference — Company Module

## Entity-Relationship Diagram

```mermaid
erDiagram
    COMPANY ||--|{ USERS : "employs"
    COMPANY ||--o{ VENDORS : "does business with"
    COMPANY ||--o{ EXPENSES : "incurs"
    VENDORS ||--o{ EXPENSES : "billed by"

    COMPANY {
        uuid id PK
        varchar company_name
        varchar gstin UK
        varchar pan UK
        text address
        varchar city
        varchar state
        varchar pincode
        varchar phone
        citext email UK
    }

    USERS {
        uuid id PK
        uuid company_id FK
        varchar full_name
        citext email UK
        varchar phone
        varchar password_hash
        user_role role
        user_status status
    }

    VENDORS {
        uuid id PK
        uuid company_id FK
        varchar vendor_name
        varchar gstin
        varchar pan
        varchar contact_person
        citext email
        varchar phone
        text address
        varchar city
        varchar state
        varchar pincode
    }

    EXPENSES {
        uuid id PK
        uuid company_id FK
        uuid vendor_id FK
        expense_category category
        text description
        numeric amount
        numeric gst_amount
        date expense_date
        expense_status status
        varchar reference_number
    }
```

> **Note**: The `VENDORS` table is also referenced by the Inventory Module's `purchase_orders.vendor_id`. The `COMPANY` table is the root entity — all other tables reference it via `company_id`.

---

## Table: `company`

Master company record — the SME business entity operating the system.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `company_name` | VARCHAR(255) | NO | — | Legal name of the business |
| `gstin` | VARCHAR(15) | NO | — | 15-character GST Identification Number |
| `pan` | VARCHAR(10) | NO | — | 10-character Permanent Account Number |
| `address` | TEXT | NO | — | Registered office address |
| `city` | VARCHAR(100) | NO | — | City |
| `state` | VARCHAR(100) | NO | — | State (used for intra/inter-state GST) |
| `pincode` | VARCHAR(6) | NO | — | 6-digit Indian PIN code |
| `phone` | VARCHAR(15) | NO | — | Primary contact phone |
| `email` | CITEXT | NO | — | Primary business email (case-insensitive) |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `uq_company_gstin` | UNIQUE | `gstin` must be unique |
| `uq_company_pan` | UNIQUE | `pan` must be unique |
| `uq_company_email` | UNIQUE | `email` must be unique |
| `chk_company_gstin` | CHECK | `LENGTH(gstin) = 15` |
| `chk_company_pan` | CHECK | `LENGTH(pan) = 10` |
| `chk_company_pincode` | CHECK | `pincode` matches `^\d{6}$` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_company_state` | `state` | B-tree |

---

## Table: `users`

System users with role-based access control.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `company_id` | UUID | NO | — | FK → `company(id)` |
| `full_name` | VARCHAR(255) | NO | — | Full name of the user |
| `email` | CITEXT | NO | — | Login email (unique, case-insensitive) |
| `phone` | VARCHAR(15) | YES | — | Contact phone number |
| `password_hash` | VARCHAR(255) | NO | — | Hashed password (bcrypt or argon2) |
| `role` | `user_role` | NO | 'STAFF' | Access level: ADMIN, MANAGER, ACCOUNTANT, STAFF |
| `status` | `user_status` | NO | 'ACTIVE' | Account status: ACTIVE or INACTIVE |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `fk_users_company` | FK | → `company(id)` ON DELETE RESTRICT |
| `uq_users_email` | UNIQUE | `email` must be unique |
| `chk_users_email` | CHECK | Email must match standard email format regex |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_users_company_id` | `company_id` | B-tree |
| `idx_users_role` | `role` | B-tree |
| `idx_users_status` | `status` | B-tree |

---

## Table: `vendors`

Vendor master — suppliers from whom the company purchases goods or services.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `company_id` | UUID | NO | — | FK → `company(id)` |
| `vendor_name` | VARCHAR(255) | NO | — | Legal or trade name |
| `gstin` | VARCHAR(15) | YES | — | GSTIN (NULL for unregistered vendors) |
| `pan` | VARCHAR(10) | YES | — | PAN of the vendor |
| `contact_person` | VARCHAR(255) | YES | — | Primary contact person |
| `email` | CITEXT | YES | — | Vendor email address |
| `phone` | VARCHAR(15) | YES | — | Vendor phone number |
| `address` | TEXT | YES | — | Vendor address |
| `city` | VARCHAR(100) | YES | — | City |
| `state` | VARCHAR(100) | YES | — | State (for intra/inter-state GST determination) |
| `pincode` | VARCHAR(6) | YES | — | 6-digit Indian PIN code |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `fk_vendors_company` | FK | → `company(id)` ON DELETE RESTRICT |
| `chk_vendors_gstin` | CHECK | `gstin IS NULL OR LENGTH(gstin) = 15` |
| `chk_vendors_pan` | CHECK | `pan IS NULL OR LENGTH(pan) = 10` |
| `chk_vendors_pincode` | CHECK | `pincode IS NULL OR pincode ~ '^\d{6}$'` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_vendors_company_id` | `company_id` | B-tree |
| `idx_vendors_gstin` | `gstin` | B-tree |
| `idx_vendors_state` | `state` | B-tree |
| `idx_vendors_vendor_name` | `vendor_name` | B-tree |

---

## Table: `expenses`

Business expenses with approval workflow and optional vendor linkage.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | UUID | NO | `uuid_generate_v4()` | Primary key |
| `company_id` | UUID | NO | — | FK → `company(id)` |
| `vendor_id` | UUID | YES | — | FK → `vendors(id)` (optional) |
| `category` | `expense_category` | NO | — | Expense classification |
| `description` | TEXT | NO | — | Description of the expense |
| `amount` | NUMERIC(14,2) | NO | — | Total expense amount in INR |
| `gst_amount` | NUMERIC(14,2) | NO | 0.00 | GST paid (for input tax credit) |
| `expense_date` | DATE | NO | `CURRENT_DATE` | Date expense was incurred |
| `status` | `expense_status` | NO | 'DRAFT' | Approval workflow status |
| `reference_number` | VARCHAR(100) | YES | — | Vendor invoice/bill number |

### Constraints
| Name | Type | Rule |
|------|------|------|
| `fk_expenses_company` | FK | → `company(id)` ON DELETE RESTRICT |
| `fk_expenses_vendor` | FK | → `vendors(id)` ON DELETE SET NULL |
| `chk_expenses_amount` | CHECK | `amount >= 0` |
| `chk_expenses_gst_amount` | CHECK | `gst_amount >= 0` |

### Indexes
| Name | Columns | Type |
|------|---------|------|
| `idx_expenses_company_id` | `company_id` | B-tree |
| `idx_expenses_vendor_id` | `vendor_id` | B-tree |
| `idx_expenses_category` | `category` | B-tree |
| `idx_expenses_status` | `status` | B-tree |
| `idx_expenses_expense_date` | `expense_date` | B-tree |
| `idx_expenses_company_date` | `(company_id, expense_date)` | B-tree (composite) |

---

## Enum Types

### `user_role`
| Value | Description |
|-------|-------------|
| `ADMIN` | Full system access — manages users, company settings |
| `MANAGER` | Approves expenses, manages vendors, views reports |
| `ACCOUNTANT` | Creates expenses, manages financial data |
| `STAFF` | Basic access — logs expenses, views own data |

### `user_status`
| Value | Description |
|-------|-------------|
| `ACTIVE` | User can log in and perform actions |
| `INACTIVE` | User account is disabled (soft-delete) |

### `expense_status`
| Value | Description |
|-------|-------------|
| `DRAFT` | Expense logged, not yet submitted |
| `SUBMITTED` | Submitted for approval |
| `APPROVED` | Approved by manager |
| `REJECTED` | Rejected by manager |
| `PAID` | Expense paid / reimbursed |

### `expense_category`
| Value | Description |
|-------|-------------|
| `RENT` | Office/warehouse rent |
| `UTILITIES` | Electricity, water, internet, phone |
| `SALARIES` | Employee salaries and wages |
| `OFFICE_SUPPLIES` | Stationery, consumables |
| `TRAVEL` | Business travel expenses |
| `MAINTENANCE` | Repairs and maintenance |
| `PROFESSIONAL_FEES` | Legal, audit, consultation fees |
| `MARKETING` | Advertising and promotion |
| `INSURANCE` | Business insurance premiums |
| `MISCELLANEOUS` | Other uncategorised expenses |
