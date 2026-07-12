import { apiClient } from './client';
import type {
  Customer,
  CustomerCreateInput,
  CustomerUpdateInput,
  CustomerListResponse,
} from '../types/customer';

export const customerApi = {
  getCustomers: async (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    status?: string;
    customer_type?: string;
    customer_category?: string;
    billing_state?: string;
    sort_by?: string;
    sort_order?: string;
  }): Promise<CustomerListResponse> => {
    const response = await apiClient.get<CustomerListResponse>('/api/v1/customers/', {
      params,
    });
    return response.data;
  },

  getCustomerById: async (id: string): Promise<Customer> => {
    const response = await apiClient.get<Customer>(`/api/v1/customers/${id}`);
    return response.data;
  },

  createCustomer: async (data: CustomerCreateInput): Promise<Customer> => {
    const response = await apiClient.post<Customer>('/api/v1/customers/', data);
    return response.data;
  },

  updateCustomer: async (id: string, data: CustomerUpdateInput): Promise<Customer> => {
    const response = await apiClient.put<Customer>(`/api/v1/customers/${id}`, data);
    return response.data;
  },

  deleteCustomer: async (id: string): Promise<Customer> => {
    const response = await apiClient.delete<Customer>(`/api/v1/customers/${id}`);
    return response.data;
  },
};
