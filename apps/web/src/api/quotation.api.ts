import { apiClient } from './client';
import type {
  Quotation,
  QuotationCreateInput,
  QuotationUpdateInput,
  QuotationStatusInput,
  QuotationListResponse,
} from '../types/quotation';

export const quotationApi = {
  getQuotations: async (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    status?: string;
    company_id?: string;
    customer_id?: string;
    sort_by?: string;
    sort_order?: string;
  }): Promise<QuotationListResponse> => {
    const response = await apiClient.get<QuotationListResponse>('/api/v1/quotations/', {
      params,
    });
    return response.data;
  },

  getQuotationById: async (id: string): Promise<Quotation> => {
    const response = await apiClient.get<Quotation>(`/api/v1/quotations/${id}`);
    return response.data;
  },

  createQuotation: async (data: QuotationCreateInput): Promise<Quotation> => {
    const response = await apiClient.post<Quotation>('/api/v1/quotations/', data);
    return response.data;
  },

  updateQuotation: async (id: string, data: QuotationUpdateInput): Promise<Quotation> => {
    const response = await apiClient.put<Quotation>(`/api/v1/quotations/${id}`, data);
    return response.data;
  },

  updateQuotationStatus: async (id: string, data: QuotationStatusInput): Promise<Quotation> => {
    const response = await apiClient.patch<Quotation>(`/api/v1/quotations/${id}/status`, data);
    return response.data;
  },

  deleteQuotation: async (id: string): Promise<Quotation> => {
    const response = await apiClient.delete<Quotation>(`/api/v1/quotations/${id}`);
    return response.data;
  },

  convertToInvoice: async (id: string, data?: { due_date?: string; notes?: string }): Promise<any> => {
    const response = await apiClient.post<any>(`/api/v1/quotations/${id}/convert`, data);
    return response.data;
  },

  getQuotationPdfUrl: (id: string): string => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
    return `${API_BASE}/api/v1/quotations/${id}/pdf`;
  },

  sendQuotationEmail: async (id: string, email: string): Promise<any> => {
    const response = await apiClient.post<any>(`/api/v1/quotations/${id}/email`, {
      recipient_email: email,
    });
    return response.data;
  },

  shareQuotation: async (id: string, channel: string, recipient: string, baseUrl?: string): Promise<any> => {
    const response = await apiClient.post<any>(`/api/v1/quotations/${id}/share`, {
      channel,
      recipient,
      base_url: baseUrl,
    });
    return response.data;
  },
};
