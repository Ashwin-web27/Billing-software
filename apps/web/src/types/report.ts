export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface VendorPurchaseSummary {
  vendor_id: string;
  vendor_name: string;
  purchase_count: number;
  total_amount: number;
}

export interface MonthlyPurchaseSummary {
  month: string;
  purchase_count: number;
  total_amount: number;
  gst_paid: number;
}

export interface ProductStockInfo {
  product_id: string;
  sku: string;
  product_name: string;
  current_stock: number;
}

export interface InventoryValueInfo {
  product_id: string;
  sku: string;
  product_name: string;
  current_stock: number;
  cost_price: number;
  total_value: number;
}

export interface StockMovementInfo {
  id: string;
  product_id: string;
  product_name: string;
  sku: string;
  transaction_type: string;
  quantity_change: number;
  reference_type: string;
  reference_id: string | null;
  created_at: string;
}

export interface ProductSalesSpeed {
  product_id: string;
  sku: string;
  product_name: string;
  total_qty_sold: number;
}

export interface SalesReport {
  invoice_count: number;
  total_sales: number;
  gst_collected: number;
  discount: number;
  net_revenue: number;
}

export interface PurchaseReport {
  purchase_count: number;
  total_purchase_value: number;
  gst_paid: number;
  vendor_wise_summary: VendorPurchaseSummary[];
  monthly_summary: MonthlyPurchaseSummary[];
}

export interface InventoryReport {
  current_stock: ProductStockInfo[];
  inventory_value: InventoryValueInfo[];
  stock_movements: StockMovementInfo[];
  low_stock_products: ProductStockInfo[];
  out_of_stock_products: ProductStockInfo[];
  fast_moving_products: ProductSalesSpeed[];
  slow_moving_products: ProductSalesSpeed[];
}

export interface CustomerReportItem {
  customer_id: string;
  customer_name: string;
  invoice_count: number;
  total_sales: number;
  outstanding_balance: number;
  last_purchase_date: string | null;
}

export interface VendorReportItem {
  vendor_id: string;
  vendor_name: string;
  po_count: number;
  total_purchases: number;
  pending_pos_count: number;
}

export interface CategoryExpenseSummary {
  category: string;
  total_amount: number;
}

export interface MonthlyExpenseSummary {
  month: string;
  total_amount: number;
}

export interface ExpenseReport {
  category_wise_expenses: CategoryExpenseSummary[];
  monthly_expenses: MonthlyExpenseSummary[];
  expense_trends: ChartDataPoint[];
}

export interface GstReport {
  cgst_collected: number;
  sgst_collected: number;
  igst_collected: number;
  gst_paid: number;
  net_gst_liability: number;
  tax_summary: ChartDataPoint[];
}

export interface PaymentMethodSummary {
  method: string;
  total_amount: number;
}

export interface PaymentReport {
  received_payments: number;
  pending_payments: number;
  overdue_payments: number;
  collection_trends: ChartDataPoint[];
  payment_method_summary: PaymentMethodSummary[];
}

export interface ProfitLossReport {
  revenue: number;
  purchase_cost: number;
  expenses: number;
  gross_profit: number;
  net_profit: number;
}

export interface CustomerQuotationSummary {
  customer_id: string;
  customer_name: string;
  quotation_count: number;
  total_amount: number;
}

export interface MonthlyQuotationSummary {
  month: string;
  quotation_count: number;
  total_amount: number;
}

export interface QuotationReport {
  total_quotations: number;
  draft_quotations: number;
  sent_quotations: number;
  accepted_quotations: number;
  rejected_quotations: number;
  expired_quotations: number;
  converted_quotations: number;
  total_value: number;
  accepted_value: number;
  converted_value: number;
  monthly_summary: MonthlyQuotationSummary[];
  customer_wise_summary: CustomerQuotationSummary[];
}
