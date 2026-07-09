import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { quotationApi } from '../api/quotation.api';
import type {
  QuotationCreateInput,
  QuotationUpdateInput,
  QuotationStatusInput,
} from '../types/quotation';

export const useQuotations = (params?: {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  company_id?: string;
  customer_id?: string;
  sort_by?: string;
  sort_order?: string;
}) => {
  return useQuery({
    queryKey: ['quotations', params],
    queryFn: () => quotationApi.getQuotations(params),
  });
};

export const useQuotation = (id?: string) => {
  return useQuery({
    queryKey: ['quotation', id],
    queryFn: () => quotationApi.getQuotationById(id!),
    enabled: !!id,
  });
};

export const useCreateQuotation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: QuotationCreateInput) => quotationApi.createQuotation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
    },
  });
};

export const useUpdateQuotation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: QuotationUpdateInput }) =>
      quotationApi.updateQuotation(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['quotation', variables.id] });
    },
  });
};

export const useUpdateQuotationStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: QuotationStatusInput }) =>
      quotationApi.updateQuotationStatus(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['quotation', variables.id] });
    },
  });
};

export const useDeleteQuotation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => quotationApi.deleteQuotation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
    },
  });
};

export const useConvertQuotation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data?: { due_date?: string; notes?: string } }) =>
      quotationApi.convertToInvoice(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['quotation', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['report-quotations'] });
    },
  });
};
