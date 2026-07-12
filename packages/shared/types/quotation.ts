export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';

export interface QuotationItem {
  id: string;
  quotation_id: string;
  product_id: string;
  description: string | null;
  quantity: number;
  unit: string | null;
  unit_price: number;
  discount_percentage: number;
  discount_amount: number;
  gst_rate: number;
  tax_amount: number;
  line_total: number;
}

export interface Quotation {
  id: string;
  company_id: string;
  customer_id: string;
  quotation_number: string;
  quotation_date: string;
  valid_until: string | null;
  reference_number: string | null;
  sales_person: string | null;
  subtotal: number;
  discount_type: 'PERCENTAGE' | 'FLAT' | null;
  discount_value: number;
  discount_amount: number;
  tax_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  round_off: number;
  grand_total: number;
  status: QuotationStatus;
  notes: string | null;
  terms_conditions: string | null;
  created_by: string | null;
  updated_by: string | null;
  invoice_id?: string | null;
  invoice_number?: string | null;
  invoice_status?: string | null;
  converted_at?: string | null;
  converted_by?: string | null;
  converted_by_name?: string | null;
  created_at: string;
  updated_at: string;
  items: QuotationItem[];
}

export interface QuotationItemInput {
  product_id: string;
  description?: string | null;
  quantity: number;
  unit?: string | null;
  unit_price: number;
  discount_percentage?: number;
  gst_rate?: number;
}

export interface QuotationCreateInput {
  company_id: string;
  customer_id: string;
  quotation_date?: string;
  valid_until?: string | null;
  reference_number?: string | null;
  sales_person?: string | null;
  discount_type?: 'PERCENTAGE' | 'FLAT' | null;
  discount_value?: number;
  notes?: string | null;
  terms_conditions?: string | null;
  items: QuotationItemInput[];
}

export interface QuotationUpdateInput {
  customer_id?: string;
  quotation_date?: string;
  valid_until?: string | null;
  reference_number?: string | null;
  sales_person?: string | null;
  discount_type?: 'PERCENTAGE' | 'FLAT' | null;
  discount_value?: number;
  status?: QuotationStatus;
  notes?: string | null;
  terms_conditions?: string | null;
  items?: QuotationItemInput[];
}

export interface QuotationStatusInput {
  status: QuotationStatus;
}

export interface QuotationListResponse {
  items: Quotation[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary?: {
    total_value: number;
    pending: number;
    accepted: number;
  } | null;
}

export interface QuotationFilters {
  status?: QuotationStatus;
  customer_id?: string;
}
