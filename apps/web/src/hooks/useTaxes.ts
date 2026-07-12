import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taxApi } from '../api/tax.api';
import type { TaxQueryFilters } from '../types/tax';

export const useTaxes = (params?: TaxQueryFilters) => {
  return useQuery({
    queryKey: ['taxes', params],
    queryFn: () => taxApi.getTaxes(params),
  });
};

export const useTax = (id?: string) => {
  return useQuery({
    queryKey: ['tax', id],
    queryFn: () => taxApi.getTaxById(id!),
    enabled: !!id,
  });
};

export const useCreateTax = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => taxApi.createTax(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxes'] });
    },
  });
};

export const useUpdateTax = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      taxApi.updateTax(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['taxes'] });
      queryClient.invalidateQueries({ queryKey: ['tax', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
};

export const useDeleteTax = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => taxApi.deleteTax(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
};
