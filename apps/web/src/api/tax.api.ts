import { apiClient } from './client';
import type {
  TaxConfiguration,
  TaxQueryFilters,
  PaginatedTaxesResponse,
} from '../types/tax';

export const taxApi = {
  getTaxes: async (params?: TaxQueryFilters): Promise<PaginatedTaxesResponse> => {
    const response = await apiClient.get<PaginatedTaxesResponse>('/api/v1/taxes/', {
      params,
    });
    return response.data;
  },

  getTaxById: async (id: string): Promise<TaxConfiguration> => {
    const response = await apiClient.get<TaxConfiguration>(`/api/v1/taxes/${id}`);
    return response.data;
  },

  createTax: async (data: Partial<TaxConfiguration>): Promise<TaxConfiguration> => {
    const response = await apiClient.post<TaxConfiguration>('/api/v1/taxes/', data);
    return response.data;
  },

  updateTax: async (id: string, data: Partial<TaxConfiguration>): Promise<TaxConfiguration> => {
    const response = await apiClient.put<TaxConfiguration>(`/api/v1/taxes/${id}`, data);
    return response.data;
  },

  deleteTax: async (id: string): Promise<TaxConfiguration> => {
    const response = await apiClient.delete<TaxConfiguration>(`/api/v1/taxes/${id}`);
    return response.data;
  },
};
