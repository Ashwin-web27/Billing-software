export interface Vendor {
  id: string;
  company_id: string;
  vendor_code: string;
  vendor_name: string;
  business_name: string | null;
  contact_person: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  website: string | null;
  gstin: string | null;
  pan: string | null;
  vendor_type: 'Manufacturer' | 'Distributor' | 'Wholesaler' | 'Retailer' | 'Service Provider' | 'Individual';
  gst_treatment: string | null;
  msme_registered: boolean;
  reverse_charge: boolean;

  // Address
  address_line1: string;
  address_line2: string | null;
  city: string;
  district: string | null;
  state: string;
  pincode: string;
  country: string;

  // Bank Details
  account_holder_name: string | null;
  bank_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  branch_name: string | null;
  upi_id: string | null;

  // Financial Details
  opening_balance: number;
  outstanding_balance: number;
  credit_days: number;
  payment_terms: string | null;

  // Business Details
  preferred_vendor: boolean;
  supply_category: string | null;
  notes: string | null;
  internal_notes: string | null;
  status: 'ACTIVE' | 'INACTIVE';

  created_by?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VendorCreateInput {
  vendor_name: string;
  business_name?: string | null;
  contact_person?: string | null;
  phone?: string | null;
  alternate_phone?: string | null;
  email?: string | null;
  website?: string | null;
  gstin?: string | null;
  pan?: string | null;
  vendor_type: 'Manufacturer' | 'Distributor' | 'Wholesaler' | 'Retailer' | 'Service Provider' | 'Individual';
  gst_treatment?: string | null;
  msme_registered: boolean;
  reverse_charge: boolean;

  // Address
  address_line1: string;
  address_line2?: string | null;
  city: string;
  district?: string | null;
  state: string;
  pincode: string;
  country: string;

  // Bank Details
  account_holder_name?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  ifsc_code?: string | null;
  branch_name?: string | null;
  upi_id?: string | null;

  // Financial Details
  opening_balance: number;
  outstanding_balance: number;
  credit_days: number;
  payment_terms?: string | null;

  // Business Details
  preferred_vendor: boolean;
  supply_category?: string | null;
  notes?: string | null;
  internal_notes?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface VendorUpdateInput extends Partial<VendorCreateInput> {}

export interface VendorListResponse {
  items: Vendor[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface VendorFilters {
  status?: string;
  vendor_type?: string;
  preferred_vendor?: boolean;
  state?: string;
}
