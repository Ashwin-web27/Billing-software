export type Role = string;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface CompanyMembership {
  company_id: string;
  company_name: string;
  gstin: string | null;
  role: Role;
  is_default: boolean;
  is_active: boolean;
  permissions: string[];
}

export interface CompanyUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: string[];
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  companies: CompanyMembership[];
  activeCompany: CompanyMembership;
}

export interface RegisterPayload {
  owner_name: string;
  email: string;
  password: string;
  phone?: string;
  company_name: string;
  company_gstin?: string;
  company_state: string;
}

export interface RegisterPending {
  message: string;
  userId: string;
  emailMasked: string;
  expiresInSeconds: number;
}
