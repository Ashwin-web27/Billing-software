import { apiClient } from './client';
import type {
  Payment,
  PaymentCreateInput,
  PaymentUpdateInput,
  PaymentListResponse,
  PaymentQueryFilters,
} from '../types/payment';

export const paymentApi = {
  getPayments: async (params?: PaymentQueryFilters): Promise<PaymentListResponse> => {
    const response = await apiClient.get<PaymentListResponse>('/api/v1/payments/', {
      params,
    });
    return response.data;
  },

  getPaymentById: async (id: string): Promise<Payment> => {
    const response = await apiClient.get<Payment>(`/api/v1/payments/${id}`);
    return response.data;
  },

  createPayment: async (data: PaymentCreateInput): Promise<Payment> => {
    const response = await apiClient.post<Payment>('/api/v1/payments/', data);
    return response.data;
  },

  updatePayment: async (id: string, data: PaymentUpdateInput): Promise<Payment> => {
    const response = await apiClient.put<Payment>(`/api/v1/payments/${id}`, data);
    return response.data;
  },

  deletePayment: async (id: string): Promise<Payment> => {
    const response = await apiClient.delete<Payment>(`/api/v1/payments/${id}`);
    return response.data;
  },
};
