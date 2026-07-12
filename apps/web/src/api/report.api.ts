import { apiClient } from './client';
import type {
  SalesReport,
  PurchaseReport,
  InventoryReport,
  CustomerReportItem,
  VendorReportItem,
  ExpenseReport,
  GstReport,
  PaymentReport,
  ProfitLossReport,
  ChartDataPoint,
  QuotationReport,
} from '../types/report';

export const reportApi = {
  getSalesReport: async (params?: {
    from_date?: string;
    to_date?: string;
    customer_id?: string;
    status?: string;
  }): Promise<SalesReport> => {
    const response = await apiClient.get<SalesReport>('/api/v1/reports/sales', { params });
    return response.data;
  },

  getPurchaseReport: async (params?: {
    from_date?: string;
    to_date?: string;
    vendor_id?: string;
  }): Promise<PurchaseReport> => {
    const response = await apiClient.get<PurchaseReport>('/api/v1/reports/purchases', { params });
    return response.data;
  },

  getInventoryReport: async (): Promise<InventoryReport> => {
    const response = await apiClient.get<InventoryReport>('/api/v1/reports/inventory');
    return response.data;
  },

  getCustomerReport: async (): Promise<CustomerReportItem[]> => {
    const response = await apiClient.get<CustomerReportItem[]>('/api/v1/reports/customers');
    return response.data;
  },

  getVendorReport: async (): Promise<VendorReportItem[]> => {
    const response = await apiClient.get<VendorReportItem[]>('/api/v1/reports/vendors');
    return response.data;
  },

  getExpenseReport: async (params?: {
    from_date?: string;
    to_date?: string;
    category?: string;
  }): Promise<ExpenseReport> => {
    const response = await apiClient.get<ExpenseReport>('/api/v1/reports/expenses', { params });
    return response.data;
  },

  getGstReport: async (params?: {
    period?: 'monthly' | 'quarterly' | 'yearly';
    year?: number;
    month_or_quarter?: number;
  }): Promise<GstReport> => {
    const response = await apiClient.get<GstReport>('/api/v1/reports/gst', { params });
    return response.data;
  },

  getPaymentReport: async (params?: {
    from_date?: string;
    to_date?: string;
    method?: string;
  }): Promise<PaymentReport> => {
    const response = await apiClient.get<PaymentReport>('/api/v1/reports/payments', { params });
    return response.data;
  },

  getProfitLossReport: async (params?: {
    from_date?: string;
    to_date?: string;
  }): Promise<ProfitLossReport> => {
    const response = await apiClient.get<ProfitLossReport>('/api/v1/reports/profit-loss', { params });
    return response.data;
  },

  getChartData: async (chartName: string): Promise<ChartDataPoint[]> => {
    const response = await apiClient.get<ChartDataPoint[]>(`/api/v1/reports/charts/${chartName}`);
    return response.data;
  },

  exportReport: async (params: {
    report_type: string;
    format: 'csv' | 'excel' | 'pdf';
    from_date?: string;
    to_date?: string;
  }): Promise<Blob> => {
    const response = await apiClient.get<Blob>('/api/v1/reports/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  getQuotationReport: async (params?: {
    from_date?: string;
    to_date?: string;
    customer_id?: string;
  }): Promise<QuotationReport> => {
    const response = await apiClient.get<QuotationReport>('/api/v1/reports/quotations', { params });
    return response.data;
  },
};
