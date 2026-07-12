export interface Customer {
  id: string;
  company_id: string;
  customer_code: string;
  customer_name: string;
  business_name: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  website: string | null;
  gstin: string | null;
  pan: string | null;
  customer_type: 'Business' | 'Individual';
  customer_category: 'B2B' | 'B2C' | 'Export' | 'SEZ';
  gst_treatment: string | null;
  reverse_charge: boolean;
  billing_address_line1: string;
  billing_address_line2: string | null;
  billing_city: string;
  billing_district: string | null;
  billing_state: string;
  billing_pincode: string;
  billing_country: string;
  same_as_billing: boolean;
  shipping_address_line1: string | null;
  shipping_address_line2: string | null;
  shipping_city: string | null;
  shipping_district: string | null;
  shipping_state: string | null;
  shipping_pincode: string | null;
  shipping_country: string | null;
  credit_limit: number;
  credit_days: number;
  opening_balance: number;
  outstanding_balance: number;
  payment_terms: string | null;
  notes: string | null;
  internal_notes: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerCreateInput {
  customer_name: string;
  business_name?: string | null;
  phone?: string | null;
  alternate_phone?: string | null;
  email?: string | null;
  website?: string | null;
  gstin?: string | null;
  pan?: string | null;
  customer_type: 'Business' | 'Individual';
  customer_category: 'B2B' | 'B2C' | 'Export' | 'SEZ';
  gst_treatment?: string | null;
  reverse_charge: boolean;
  billing_address_line1: string;
  billing_address_line2?: string | null;
  billing_city: string;
  billing_district?: string | null;
  billing_state: string;
  billing_pincode: string;
  billing_country: string;
  same_as_billing: boolean;
  shipping_address_line1?: string | null;
  shipping_address_line2?: string | null;
  shipping_city?: string | null;
  shipping_district?: string | null;
  shipping_state?: string | null;
  shipping_pincode?: string | null;
  shipping_country?: string | null;
  credit_limit: number;
  credit_days: number;
  opening_balance: number;
  outstanding_balance: number;
  payment_terms?: string | null;
  notes?: string | null;
  internal_notes?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface CustomerUpdateInput extends Partial<CustomerCreateInput> {}

export interface CustomerListResponse {
  items: Customer[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CustomerFilters {
  status?: string;
  customer_type?: string;
  customer_category?: string;
  billing_state?: string;
}
