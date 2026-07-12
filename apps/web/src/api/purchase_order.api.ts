import { apiClient } from './client';
import type {
  PurchaseOrder,
  PurchaseOrderCreateInput,
  PurchaseOrderUpdateInput,
  PurchaseOrderListResponse,
  PurchaseOrderQueryFilters,
} from '../types/purchase_order';

export const purchaseOrderApi = {
  getPurchaseOrders: async (params?: PurchaseOrderQueryFilters): Promise<PurchaseOrderListResponse> => {
    const response = await apiClient.get<PurchaseOrderListResponse>('/api/v1/purchase-orders/', {
      params,
    });
    return response.data;
  },

  getPurchaseOrderById: async (id: string): Promise<PurchaseOrder> => {
    const response = await apiClient.get<PurchaseOrder>(`/api/v1/purchase-orders/${id}`);
    return response.data;
  },

  createPurchaseOrder: async (data: PurchaseOrderCreateInput): Promise<PurchaseOrder> => {
    const response = await apiClient.post<PurchaseOrder>('/api/v1/purchase-orders/', data);
    return response.data;
  },

  updatePurchaseOrder: async (id: string, data: PurchaseOrderUpdateInput): Promise<PurchaseOrder> => {
    const response = await apiClient.put<PurchaseOrder>(`/api/v1/purchase-orders/${id}`, data);
    return response.data;
  },

  deletePurchaseOrder: async (id: string): Promise<PurchaseOrder> => {
    const response = await apiClient.delete<PurchaseOrder>(`/api/v1/purchase-orders/${id}`);
    return response.data;
  },
};
