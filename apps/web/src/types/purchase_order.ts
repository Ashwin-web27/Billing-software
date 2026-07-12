export type PoStatus = 'DRAFT' | 'SENT' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';

export interface PoItem {
  id: string;
  purchase_order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  gst_rate_snapshot: number;
  tax_amount: number;
  line_total: number;
}

export interface PoItemCreateInput {
  product_id: string;
  quantity: number;
  unit_price: number;
}

export interface PurchaseOrder {
  id: string;
  vendor_id: string;
  po_number: string;
  po_date: string;
  status: PoStatus;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total_amount: number;
  created_at: string;
  items: PoItem[];
}

export interface PurchaseOrderCreateInput {
  vendor_id: string;
  po_date?: string;
  status?: PoStatus;
  items?: PoItemCreateInput[];
}

export interface PurchaseOrderUpdateInput {
  vendor_id?: string;
  po_date?: string;
  status?: PoStatus;
  items?: PoItemCreateInput[];
}

export interface PurchaseOrderListResponse {
  items: PurchaseOrder[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PurchaseOrderQueryFilters {
  page?: number;
  page_size?: number;
  search?: string;
  vendor_id?: string;
  status?: PoStatus;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
