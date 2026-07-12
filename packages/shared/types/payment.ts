export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'UPI' | 'CHEQUE' | 'OTHER';

export interface Payment {
  id: string;
  invoice_id: string;
  amount: number;
  payment_date: string;
  method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
}

export interface PaymentCreateInput {
  invoice_id: string;
  amount: number;
  payment_date?: string;
  method: PaymentMethod;
  reference_number?: string | null;
  notes?: string | null;
}

export interface PaymentUpdateInput {
  amount?: number;
  payment_date?: string;
  method?: PaymentMethod;
  reference_number?: string | null;
  notes?: string | null;
}

export interface PaymentListResponse {
  items: Payment[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PaymentQueryFilters {
  page?: number;
  page_size?: number;
  invoice_id?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
