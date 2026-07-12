import { apiClient } from './client';
import type {
  Product,
  ProductsQueryFilters,
  PaginatedProductsResponse,
} from '../types/product';
import type { ProductFormValues } from '../utils/product.validation';

export interface ProductHistoryItem {
  id: string;
  product_id: string;
  transaction_type: string;
  reference_type: string;
  reference_id: string | null;
  quantity_change: number;
  created_at: string;
}

export interface PaginatedProductHistoryResponse {
  items: ProductHistoryItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export const productApi = {
  getProducts: async (params?: ProductsQueryFilters): Promise<PaginatedProductsResponse> => {
    const response = await apiClient.get<PaginatedProductsResponse>('/api/v1/products/', {
      params,
    });
    return response.data;
  },

  getProductById: async (id: string): Promise<Product> => {
    const response = await apiClient.get<Product>(`/api/v1/products/${id}`);
    return response.data;
  },

  createProduct: async (data: ProductFormValues): Promise<Product> => {
    const response = await apiClient.post<Product>('/api/v1/products/', data);
    return response.data;
  },

  updateProduct: async (id: string, data: Partial<ProductFormValues>): Promise<Product> => {
    const response = await apiClient.put<Product>(`/api/v1/products/${id}`, data);
    return response.data;
  },

  deleteProduct: async (id: string): Promise<Product> => {
    const response = await apiClient.delete<Product>(`/api/v1/products/${id}`);
    return response.data;
  },

  getProductHistory: async (id: string, params?: { page?: number; page_size?: number }): Promise<PaginatedProductHistoryResponse> => {
    const response = await apiClient.get<PaginatedProductHistoryResponse>(`/api/v1/products/${id}/history`, {
      params,
    });
    return response.data;
  },

  getLowStock: async (params?: { page?: number; page_size?: number }): Promise<PaginatedProductsResponse> => {
    const response = await apiClient.get<PaginatedProductsResponse>('/api/v1/products/low-stock', {
      params,
    });
    return response.data;
  },

  getInventoryValuation: async (): Promise<any> => {
    const response = await apiClient.get<any>('/api/v1/inventory/valuation');
    return response.data;
  },
};
