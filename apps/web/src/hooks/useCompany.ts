import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { companyApi } from '../api/company.api';
import { useAuth } from './useAuth';
import type { Company } from '../types/auth';

export const useCompany = (id?: string) => {
  return useQuery({
    queryKey: ['company', id],
    queryFn: () => companyApi.getCompanyById(id!),
    enabled: !!id,
  });
};

export const useUpdateCompany = () => {
  const queryClient = useQueryClient();
  const { updateCompany: refreshContextCompany } = useAuth();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Company> }) =>
      companyApi.updateCompany(id, data),
    onSuccess: (updatedCompany, variables) => {
      // Invalidate queries to trigger components reload
      queryClient.invalidateQueries({ queryKey: ['company', variables.id] });
      
      // Update global context company profile
      refreshContextCompany(updatedCompany);
    },
  });
};

export const useUploadCompanyFile = () => {
  const queryClient = useQueryClient();
  const { updateCompany: refreshContextCompany } = useAuth();

  return useMutation({
    mutationFn: ({
      id,
      category,
      file,
    }: {
      id: string;
      category: string;
      file: File;
    }) => companyApi.uploadAsset(id, category, file),
    onSuccess: (updatedCompany, variables) => {
      queryClient.invalidateQueries({ queryKey: ['company', variables.id] });
      refreshContextCompany(updatedCompany);
    },
  });
};
