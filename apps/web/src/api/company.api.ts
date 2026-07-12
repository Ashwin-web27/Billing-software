import { apiClient } from './client';
import type { Company } from '../types/auth';

export const companyApi = {
  getCompanyById: async (id: string): Promise<Company> => {
    const response = await apiClient.get<Company>(`/api/v1/company/${id}`);
    return response.data;
  },

  updateCompany: async (id: string, data: Partial<Company>): Promise<Company> => {
    const response = await apiClient.put<Company>(`/api/v1/company/${id}`, data);
    return response.data;
  },

  uploadAsset: async (id: string, category: string, file: File): Promise<Company> => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<Company>(
      `/api/v1/company/${id}/upload/${category}`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },
};
