export type ExpenseCategory =
  | 'RENT'
  | 'UTILITIES'
  | 'SALARIES'
  | 'OFFICE_SUPPLIES'
  | 'TRAVEL'
  | 'MAINTENANCE'
  | 'PROFESSIONAL_FEES'
  | 'MARKETING'
  | 'INSURANCE'
  | 'MISCELLANEOUS';

export type ExpenseStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface Expense {
  id: string;
  company_id: string;
  vendor_id: string | null;
  category: ExpenseCategory;
  description: string;
  amount: number;
  gst_amount: number;
  expense_date: string;
  status: ExpenseStatus;
  reference_number: string | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCreateInput {
  company_id: string;
  vendor_id?: string | null;
  category: ExpenseCategory;
  description: string;
  amount: number;
  gst_amount?: number;
  expense_date?: string;
  status?: ExpenseStatus;
  reference_number?: string | null;
  receipt_url?: string | null;
}

export interface ExpenseUpdateInput {
  vendor_id?: string | null;
  category?: ExpenseCategory;
  description?: string;
  amount?: number;
  gst_amount?: number;
  expense_date?: string;
  status?: ExpenseStatus;
  reference_number?: string | null;
  receipt_url?: string | null;
}

export interface ExpenseListResponse {
  items: Expense[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ExpenseQueryFilters {
  page?: number;
  page_size?: number;
  search?: string;
  date_from?: string;
  date_to?: string;
  vendor_id?: string;
  category?: ExpenseCategory | '';
  status?: ExpenseStatus | '';
  min_amount?: number;
  max_amount?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
