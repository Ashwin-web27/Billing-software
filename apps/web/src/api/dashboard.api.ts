import { apiClient } from './client';
import type { DashboardMetrics } from '../types/dashboard';

export const dashboardApi = {
  getDashboardMetrics: async (): Promise<DashboardMetrics> => {
    const response = await apiClient.get<DashboardMetrics>('/api/v1/dashboard/');
    return response.data;
  },
};
