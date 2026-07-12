export type UserRole = string;
export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface User {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  visible_pages?: string[];
  status: UserStatus;
}

export interface Company {
  id: string;
  company_name: string;
  gstin: string;
  pan: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  company_email?: string;
  created_at?: string;
  updated_at?: string;

  // Section 1: Company Info
  legal_business_name?: string | null;
  business_type?: string | null;
  alternate_phone?: string | null;
  company_description?: string | null;
  business_registration_number?: string | null;
  msme_number?: string | null;

  // Section 2: Address
  address_line2?: string | null;
  district?: string | null;
  country: string;

  // Section 3: Bank Details
  bank_name?: string | null;
  bank_account_holder?: string | null;
  bank_account_number?: string | null;
  bank_ifsc_code?: string | null;
  bank_branch_name?: string | null;
  bank_upi_id?: string | null;
  bank_qr_code_url?: string | null;

  // Section 4: Invoice Settings
  invoice_prefix: string;
  quotation_prefix: string;
  purchase_order_prefix: string;
  customer_prefix: string;
  vendor_prefix: string;
  product_prefix: string;
  auto_increment_number: number;
  invoice_footer?: string | null;
  terms_conditions?: string | null;
  default_notes?: string | null;
  signature_url?: string | null;
  company_seal_url?: string | null;

  // Section 5: GST Settings
  gst_registered: boolean;
  composition_scheme: boolean;
  gst_type?: string | null;
  default_gst_rate: number;
  enable_reverse_charge: boolean;
  enable_eway_bill: boolean;
  enable_einvoice: boolean;

  // Section 6: Branding
  logo_url?: string | null;
  dark_logo_url?: string | null;
  light_logo_url?: string | null;
  favicon_url?: string | null;
  primary_color: string;
  secondary_color: string;

  // Section 7: Preferences
  website?: string | null;
  currency: string;
  timezone: string;
  language: string;
  financial_year: string;
  date_format: string;
  number_format: string;

  // Section 8: Subscription details
  subscription_plan: string;
  subscription_status: string;
  trial_ends_at?: string | null;
  license_key?: string | null;

  // Section 9: Security
  allow_staff_registration: boolean;
  allow_staff_delete: boolean;
  allow_invoice_edit: boolean;
  allow_stock_negative: boolean;
  require_otp_login: boolean;
  password_expiry_days: number;

  // Section 10: Audit details
  created_by?: string | null;
  updated_by?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
  refresh_token?: string;
}

export interface SetupResponse {
  message: string;
}

export interface RegisterResponse {
  message: string;
  user: User;
}

export interface CommonResponse {
  message: string;
}

export interface ApiError {
  error_code?: string;
  detail: string | { loc: string[]; msg: string; type: string }[];
  status_code?: number;
}
