export type InvoiceStatus = 'DRAFT' | 'FINALIZED' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE';

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  gst_rate_snapshot: number;
  tax_amount: number;
  line_total: number;
}

export interface InvoiceItemCreateInput {
  product_id: string;
  quantity: number;
  unit_price: number;
}

export interface Invoice {
  id: string;
  company_id: string;
  customer_id: string;
  quotation_id: string | null;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  status: InvoiceStatus;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  place_of_supply: string | null;
  notes: string | null;
  quotation_number?: string | null;
  quotation_date?: string | null;
  sales_person?: string | null;
  created_at: string;
  updated_at: string;
  items: InvoiceItem[];
}

export interface InvoiceCreateInput {
  company_id: string;
  customer_id: string;
  quotation_id?: string | null;
  invoice_date?: string;
  due_date?: string | null;
  status?: InvoiceStatus;
  discount?: number;
  place_of_supply?: string | null;
  notes?: string | null;
  items?: InvoiceItemCreateInput[];
}

export interface InvoiceUpdateInput {
  customer_id?: string;
  invoice_date?: string;
  due_date?: string | null;
  status?: InvoiceStatus;
  discount?: number;
  place_of_supply?: string | null;
  notes?: string | null;
  items?: InvoiceItemCreateInput[];
}

export interface InvoiceListResponse {
  items: Invoice[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary?: {
    total_value: number;
    total_paid: number;
    total_due: number;
  } | null;
}

export interface InvoiceQueryFilters {
  page?: number;
  page_size?: number;
  search?: string;
  company_id?: string;
  customer_id?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
