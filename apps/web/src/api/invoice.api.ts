import { apiClient } from './client';
import type {
  Invoice,
  InvoiceCreateInput,
  InvoiceUpdateInput,
  InvoiceListResponse,
  InvoiceQueryFilters,
} from '../types/invoice';

export const invoiceApi = {
  getInvoices: async (params?: InvoiceQueryFilters): Promise<InvoiceListResponse> => {
    const response = await apiClient.get<InvoiceListResponse>('/api/v1/invoices/', {
      params,
    });
    return response.data;
  },

  getInvoiceById: async (id: string): Promise<Invoice> => {
    const response = await apiClient.get<Invoice>(`/api/v1/invoices/${id}`);
    return response.data;
  },

  createInvoice: async (data: InvoiceCreateInput): Promise<Invoice> => {
    const response = await apiClient.post<Invoice>('/api/v1/invoices/', data);
    return response.data;
  },

  updateInvoice: async (id: string, data: InvoiceUpdateInput): Promise<Invoice> => {
    const response = await apiClient.put<Invoice>(`/api/v1/invoices/${id}`, data);
    return response.data;
  },

  deleteInvoice: async (id: string): Promise<Invoice> => {
    const response = await apiClient.delete<Invoice>(`/api/v1/invoices/${id}`);
    return response.data;
  },
};
