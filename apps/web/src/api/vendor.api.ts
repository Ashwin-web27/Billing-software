import { apiClient } from './client';
import type {
  Vendor,
  VendorCreateInput,
  VendorUpdateInput,
  VendorListResponse,
} from '../types/vendor';

export const vendorApi = {
  getVendors: async (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    status?: string;
    vendor_type?: string;
    preferred_vendor?: boolean;
    state?: string;
    sort_by?: string;
    sort_order?: string;
  }): Promise<VendorListResponse> => {
    const response = await apiClient.get<VendorListResponse>('/api/v1/vendors/', {
      params,
    });
    return response.data;
  },

  getVendorById: async (id: string): Promise<Vendor> => {
    const response = await apiClient.get<Vendor>(`/api/v1/vendors/${id}`);
    return response.data;
  },

  createVendor: async (data: VendorCreateInput): Promise<Vendor> => {
    const response = await apiClient.post<Vendor>('/api/v1/vendors/', data);
    return response.data;
  },

  updateVendor: async (id: string, data: VendorUpdateInput): Promise<Vendor> => {
    const response = await apiClient.put<Vendor>(`/api/v1/vendors/${id}`, data);
    return response.data;
  },

  deleteVendor: async (id: string): Promise<Vendor> => {
    const response = await apiClient.delete<Vendor>(`/api/v1/vendors/${id}`);
    return response.data;
  },
};
