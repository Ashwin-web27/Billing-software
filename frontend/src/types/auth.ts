export type UserRole = 'ADMIN' | 'MANAGER' | 'ACCOUNTANT' | 'STAFF';
export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface User {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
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
  company_email: string;
  created_at?: string;
  updated_at?: string;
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
