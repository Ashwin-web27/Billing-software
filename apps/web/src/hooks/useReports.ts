import { useQuery } from '@tanstack/react-query';
import { reportApi } from '../api/report.api';

export const useSalesReport = (params?: {
  from_date?: string;
  to_date?: string;
  customer_id?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: ['report-sales', params],
    queryFn: () => reportApi.getSalesReport(params),
  });
};

export const usePurchaseReport = (params?: {
  from_date?: string;
  to_date?: string;
  vendor_id?: string;
}) => {
  return useQuery({
    queryKey: ['report-purchases', params],
    queryFn: () => reportApi.getPurchaseReport(params),
  });
};

export const useInventoryReport = () => {
  return useQuery({
    queryKey: ['report-inventory'],
    queryFn: () => reportApi.getInventoryReport(),
  });
};

export const useCustomerReport = () => {
  return useQuery({
    queryKey: ['report-customers'],
    queryFn: () => reportApi.getCustomerReport(),
  });
};

export const useVendorReport = () => {
  return useQuery({
    queryKey: ['report-vendors'],
    queryFn: () => reportApi.getVendorReport(),
  });
};

export const useExpenseReport = (params?: {
  from_date?: string;
  to_date?: string;
  category?: string;
}) => {
  return useQuery({
    queryKey: ['report-expenses', params],
    queryFn: () => reportApi.getExpenseReport(params),
  });
};

export const useGstReport = (params?: {
  period?: 'monthly' | 'quarterly' | 'yearly';
  year?: number;
  month_or_quarter?: number;
}) => {
  return useQuery({
    queryKey: ['report-gst', params],
    queryFn: () => reportApi.getGstReport(params),
  });
};

export const usePaymentReport = (params?: {
  from_date?: string;
  to_date?: string;
  method?: string;
}) => {
  return useQuery({
    queryKey: ['report-payments', params],
    queryFn: () => reportApi.getPaymentReport(params),
  });
};

export const useProfitLossReport = (params?: {
  from_date?: string;
  to_date?: string;
}) => {
  return useQuery({
    queryKey: ['report-profit-loss', params],
    queryFn: () => reportApi.getProfitLossReport(params),
  });
};

export const useChartData = (chartName: string) => {
  return useQuery({
    queryKey: ['report-chart', chartName],
    queryFn: () => reportApi.getChartData(chartName),
  });
};

export const useQuotationReport = (params?: {
  from_date?: string;
  to_date?: string;
  customer_id?: string;
}) => {
  return useQuery({
    queryKey: ['report-quotations', params],
    queryFn: () => reportApi.getQuotationReport(params),
  });
};
