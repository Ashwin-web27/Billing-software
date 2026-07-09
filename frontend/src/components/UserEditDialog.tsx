import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  MenuItem,
  Typography,
  Divider,
} from '@mui/material';
import { InputField, PasswordField } from './Input';
import { PrimaryButton, SecondaryButton } from './Button';
import { PasswordStrengthMeter } from './PasswordMeter';
import { checkPasswordStrength } from '../utils/password';
import type { User } from '../types/auth';

const PHONE_REGEX = /^\d{10,15}$/;

const editUserSchema = z
  .object({
    full_name: z.string().min(1, 'Full Name is required').max(255),
    email: z.string().email('Invalid email address'),
    phone: z
      .string()
      .refine((val) => val === '' || PHONE_REGEX.test(val), {
        message: 'Phone must be 10-15 digits',
      })
      .optional(),
    role: z.string().min(1, 'Role is required').max(100),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    password: z
      .string()
      .refine((val) => val === '' || val.length >= 8, {
        message: 'Password must be at least 8 characters long',
      })
      .optional(),
    confirm_password: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.password && data.password !== data.confirm_password) {
        return false;
      }
      return true;
    },
    {
      message: 'Passwords do not match',
      path: ['confirm_password'],
    }
  )
  .refine(
    (data) => {
      if (data.password && checkPasswordStrength(data.password).score < 5) {
        return false;
      }
      return true;
    },
    {
      message: 'Password does not meet all safety requirements',
      path: ['password'],
    }
  );

type EditUserFormValues = z.infer<typeof editUserSchema>;

interface UserEditDialogProps {
  user: User | null;
  open: boolean;
  onClose: () => void;
  onSave: (data: Partial<User> & { password?: string }) => Promise<void>;
  loading?: boolean;
}

export const UserEditDialog: React.FC<UserEditDialogProps> = ({
  user,
  open,
  onClose,
  onSave,
  loading = false,
}) => {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema) as any,
    mode: 'onChange',
  });

  const watchedPassword = watch('password', '');

  useEffect(() => {
    if (user && open) {
      reset({
        full_name: user.full_name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        status: user.status,
        password: '',
        confirm_password: '',
      });
    }
  }, [user, open, reset]);

  const onSubmit = async (values: EditUserFormValues) => {
    const payload: Partial<User> & { password?: string } = {
      full_name: values.full_name,
      email: values.email.trim(),
      phone: values.phone ? values.phone.trim() : null,
      role: values.role,
      status: values.status,
    };
    
    if (values.password) {
      payload.password = values.password;
    }

    await onSave(payload);
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        backdrop: {
          style: {
            backdropFilter: 'blur(3px)',
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
          },
        },
        paper: {
          sx: {
            borderRadius: '16px',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.1)',
          },
        },
      }}
    >
      <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3, pb: 1.5 }}>
        Edit User Account
      </DialogTitle>
      <Divider />
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent sx={{ p: 3 }}>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <InputField
                label="Full Name"
                placeholder="Full name"
                error={!!errors.full_name}
                helperText={errors.full_name?.message}
                {...register('full_name')}
                disabled={loading}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <InputField
                select
                label="Role"
                error={!!errors.role}
                helperText={errors.role?.message}
                {...register('role')}
                disabled={loading}
              >
                <MenuItem value="ADMIN">ADMIN</MenuItem>
                <MenuItem value="MANAGER">MANAGER</MenuItem>
                <MenuItem value="ACCOUNTANT">ACCOUNTANT</MenuItem>
                <MenuItem value="STAFF">STAFF</MenuItem>
              </InputField>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <InputField
                label="Email Address"
                placeholder="email@company.com"
                type="email"
                error={!!errors.email}
                helperText={errors.email?.message}
                {...register('email')}
                disabled={loading}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <InputField
                label="Phone Number"
                placeholder="Phone number"
                error={!!errors.phone}
                helperText={errors.phone?.message}
                {...register('phone')}
                disabled={loading}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <InputField
                select
                label="Account Status"
                error={!!errors.status}
                helperText={errors.status?.message}
                {...register('status')}
                disabled={loading}
              >
                <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                <MenuItem value="INACTIVE">INACTIVE</MenuItem>
              </InputField>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.secondary' }}>
                Change Password (Optional)
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <PasswordField
                label="New Password"
                placeholder="Leave blank to keep current"
                error={!!errors.password}
                helperText={errors.password?.message}
                {...register('password')}
                disabled={loading}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <PasswordField
                label="Confirm New Password"
                placeholder="Confirm password"
                error={!!errors.confirm_password}
                helperText={errors.confirm_password?.message}
                {...register('confirm_password')}
                disabled={loading}
              />
            </Grid>

            {watchedPassword && (
              <Grid size={{ xs: 12 }}>
                <PasswordStrengthMeter password={watchedPassword} />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2.5, gap: 1.5 }}>
          <SecondaryButton onClick={onClose} disabled={loading}>
            Cancel
          </SecondaryButton>
          <PrimaryButton type="submit" loading={loading}>
            Save Changes
          </PrimaryButton>
        </DialogActions>
      </form>
    </Dialog>
  );
};
