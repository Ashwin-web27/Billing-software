import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Button,
  Box,
} from '@mui/material';
import { InputField } from './Input';
import type { TaxConfiguration } from '../types/tax';

const taxValidationSchema = z.object({
  tax_name: z.string().min(1, 'Tax Name is required').max(100),
  tax_type: z.enum(['GST', 'IGST', 'CGST', 'SGST', 'CESS']),
  tax_percentage: z.coerce.number().min(0, 'Tax percentage must be 0% or more').max(100, 'Tax percentage cannot exceed 100%'),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  is_default: z.boolean().default(false),
  description: z.string().max(500).nullable().optional().or(z.literal('')),
  display_order: z.coerce.number().int().min(0, 'Display order must be 0 or more').default(0),
});

type TaxFormValues = z.infer<typeof taxValidationSchema>;

interface TaxDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: TaxFormValues) => Promise<void>;
  tax?: TaxConfiguration | null;
  isLoading?: boolean;
}

export const TaxDialog: React.FC<TaxDialogProps> = ({
  open,
  onClose,
  onSave,
  tax,
  isLoading = false,
}) => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaxFormValues>({
    resolver: zodResolver(taxValidationSchema) as any,
    defaultValues: {
      tax_name: '',
      tax_type: 'GST',
      tax_percentage: 0,
      status: 'Active',
      is_default: false,
      description: '',
      display_order: 0,
    },
  });

  useEffect(() => {
    if (tax) {
      reset({
        tax_name: tax.tax_name,
        tax_type: tax.tax_type,
        tax_percentage: Number(tax.tax_percentage),
        status: tax.status,
        is_default: tax.is_default,
        description: tax.description || '',
        display_order: tax.display_order,
      });
    } else {
      reset({
        tax_name: '',
        tax_type: 'GST',
        tax_percentage: 0,
        status: 'Active',
        is_default: false,
        description: '',
        display_order: 0,
      });
    }
  }, [tax, reset, open]);

  const onSubmit = async (values: TaxFormValues) => {
    await onSave(values);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {tax ? 'Edit Tax Configuration' : 'Add Tax Configuration'}
        </DialogTitle>
        <DialogContent dividers>
          <Box sx={{ mt: 1 }}>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="tax_name"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      label="Tax Name"
                      required
                      error={!!errors.tax_name}
                      helperText={errors.tax_name?.message}
                      placeholder="e.g. GST 18%"
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="tax_type"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      select
                      label="Tax Type"
                      required
                      error={!!errors.tax_type}
                      helperText={errors.tax_type?.message}
                    >
                      <MenuItem value="GST">GST</MenuItem>
                      <MenuItem value="IGST">IGST</MenuItem>
                      <MenuItem value="CGST">CGST</MenuItem>
                      <MenuItem value="SGST">SGST</MenuItem>
                      <MenuItem value="CESS">CESS</MenuItem>
                    </InputField>
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="tax_percentage"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Tax Percentage (%)"
                      required
                      error={!!errors.tax_percentage}
                      helperText={errors.tax_percentage?.message}
                      placeholder="e.g. 18"
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="display_order"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Display Order"
                      required
                      error={!!errors.display_order}
                      helperText={errors.display_order?.message}
                      placeholder="e.g. 0"
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      select
                      label="Status"
                      required
                      error={!!errors.status}
                      helperText={errors.status?.message}
                    >
                      <MenuItem value="Active">Active</MenuItem>
                      <MenuItem value="Inactive">Inactive</MenuItem>
                    </InputField>
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }} sx={{ display: 'flex', alignItems: 'center', mt: 2 }}>
                <Controller
                  name="is_default"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          color="primary"
                        />
                      }
                      label="Mark as Default Tax"
                    />
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      multiline
                      rows={3}
                      label="Description"
                      error={!!errors.description}
                      helperText={errors.description?.message}
                      placeholder="Enter optional description..."
                    />
                  )}
                />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} color="inherit" disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="primary" loading={isLoading}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
