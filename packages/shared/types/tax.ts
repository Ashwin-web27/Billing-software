export interface TaxConfiguration {
  id: string;
  company_id: string;
  tax_name: string;
  tax_type: 'GST' | 'IGST' | 'CGST' | 'SGST' | 'CESS';
  tax_percentage: number;
  status: 'Active' | 'Inactive';
  is_default: boolean;
  description: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface TaxQueryFilters {
  page?: number;
  page_size?: number;
  search?: string;
  status?: 'Active' | 'Inactive' | '';
  is_default?: boolean;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedTaxesResponse {
  items: TaxConfiguration[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
