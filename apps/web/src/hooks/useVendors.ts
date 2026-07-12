import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { vendorApi } from '../api/vendor.api';
import type { VendorCreateInput, VendorUpdateInput } from '../types/vendor';

export const useVendors = (params?: {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  vendor_type?: string;
  preferred_vendor?: boolean;
  state?: string;
  sort_by?: string;
  sort_order?: string;
}) => {
  return useQuery({
    queryKey: ['vendors', params],
    queryFn: () => vendorApi.getVendors(params),
  });
};

export const useVendor = (id?: string) => {
  return useQuery({
    queryKey: ['vendor', id],
    queryFn: () => vendorApi.getVendorById(id!),
    enabled: !!id,
  });
};

export const useCreateVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: VendorCreateInput) => vendorApi.createVendor(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
    },
  });
};

export const useUpdateVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: VendorUpdateInput }) =>
      vendorApi.updateVendor(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', variables.id] });
    },
  });
};

export const useDeleteVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => vendorApi.deleteVendor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
    },
  });
};
