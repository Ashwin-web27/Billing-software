export interface DashboardMetrics {
  today_sales: number;
  today_purchases: number;
  today_expenses: number;
  today_payments_received: number;
  current_stock_value: number;
  total_products: number;
  total_customers: number;
  total_vendors: number;
  total_purchase_orders: number;
  total_invoices: number;
  pending_payments: number;
  low_stock_products_count: number;
  monthly_revenue: number;
  monthly_profit: number;
  total_quotations?: number;
  accepted_quotations?: number;
  converted_quotations?: number;
  conversion_rate?: number;
  revenue_from_quotations?: number;
  pending_quotations?: number;
}
