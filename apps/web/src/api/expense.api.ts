import { apiClient } from './client';
import type {
  Expense,
  ExpenseCreateInput,
  ExpenseUpdateInput,
  ExpenseListResponse,
  ExpenseQueryFilters,
} from '../types/expense';

export const expenseApi = {
  getExpenses: async (params?: ExpenseQueryFilters): Promise<ExpenseListResponse> => {
    const response = await apiClient.get<ExpenseListResponse>('/api/v1/expenses/', {
      params,
    });
    return response.data;
  },

  getExpenseById: async (id: string): Promise<Expense> => {
    const response = await apiClient.get<Expense>(`/api/v1/expenses/${id}`);
    return response.data;
  },

  createExpense: async (data: ExpenseCreateInput): Promise<Expense> => {
    const response = await apiClient.post<Expense>('/api/v1/expenses/', data);
    return response.data;
  },

  updateExpense: async (id: string, data: ExpenseUpdateInput): Promise<Expense> => {
    const response = await apiClient.put<Expense>(`/api/v1/expenses/${id}`, data);
    return response.data;
  },

  deleteExpense: async (id: string): Promise<Expense> => {
    const response = await apiClient.delete<Expense>(`/api/v1/expenses/${id}`);
    return response.data;
  },
};
