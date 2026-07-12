export interface Product {
  id: string;
  company_id: string;
  product_code: string;
  sku: string;
  barcode: string | null;
  qr_code: string | null;
  
  product_name: string;
  description: string | null;
  product_type: 'Product' | 'Service';
  category: string | null;
  sub_category: string | null;
  brand: string | null;

  hsn_sac_code: string;
  gst_rate: number;

  purchase_price: number;
  cost_price: number;
  selling_price: number;
  mrp: number;
  discount_percentage: number;

  unit_of_measure: string;
  opening_stock: number;
  current_stock: number;
  reserved_stock: number;
  damaged_stock: number;
  reorder_level: number;
  minimum_stock: number;
  maximum_stock: number;

  warehouse_name: string | null;
  rack_number: string | null;
  shelf_number: string | null;

  preferred_vendor_id: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductsQueryFilters {
  page?: number;
  page_size?: number;
  search?: string;
  gst_rate?: number;
  product_type?: string;
  category?: string;
  brand?: string;
  preferred_vendor_id?: string;
  status?: string;
  stock_availability?: 'in_stock' | 'out_of_stock';
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedProductsResponse {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
