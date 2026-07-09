import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Box,
  Typography,
  Grid,
  Paper,
  CardContent,
  Avatar,
  Divider,
} from '@mui/material';
import { UserPlus, ArrowLeft } from 'lucide-react';
import { InputField, PasswordField } from '../components/Input';
import { PrimaryButton, SecondaryButton } from '../components/Button';
import { PasswordStrengthMeter } from '../components/PasswordMeter';
import { useSnackbar } from '../components/Feedback';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { checkPasswordStrength } from '../utils/password';
import type { RegisterResponse } from '../types/auth';


const PHONE_REGEX = /^\d{10,15}$/;

const registerStaffSchema = z
  .object({
    full_name: z.string().min(1, 'Full Name is required').max(255),
    email: z.string().email('Invalid email address'),
    phone: z.string().regex(PHONE_REGEX, 'Phone must be 10-15 digits'),
    role: z.string().min(1, 'Role is required').max(100).default('STAFF'),
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ['confirm_password'],
  })
  .refine((data) => checkPasswordStrength(data.password).score === 5, {
    message: 'Password does not meet all safety requirements',
    path: ['password'],
  });

type RegisterStaffFormValues = z.infer<typeof registerStaffSchema>;

export const RegisterStaffPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useSnackbar();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterStaffFormValues>({
    resolver: zodResolver(registerStaffSchema) as any,
    mode: 'onChange',
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      role: 'STAFF',
      password: '',
      confirm_password: '',
    },
  });

  const watchedPassword = watch('password', '');
  const watchedName = watch('full_name', '');

  const onSubmit = async (values: RegisterStaffFormValues) => {
    setLoading(true);
    try {
      const payload = {
        full_name: values.full_name,
        email: values.email.trim(),
        phone: values.phone.trim(),
        role: values.role,
        password: values.password,
      };

      const response = await apiClient.post<RegisterResponse>('/api/v1/auth/register', payload);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showSuccess(`Staff user "${response.data.user.full_name}" registered successfully!`);
      navigate('/users');
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to register staff user.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto', mt: { xs: 1, sm: 3 } }}>
      {/* Back button */}
      <SecondaryButton
        startIcon={<ArrowLeft size={16} />}
        onClick={() => navigate('/users')}
        sx={{ mb: 2, py: 1, px: 2, borderRadius: '12px' }}
      >
        Back to Users
      </SecondaryButton>

      <Paper
        elevation={2}
        sx={{
          borderRadius: '18px',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          backgroundColor: 'background.paper',
        }}
      >
        <CardContent sx={{ p: { xs: 3, sm: 5 } }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', gap: 3, mb: 4 }}>
            <Avatar
              sx={{
                bgcolor: 'primary.main',
                width: 72,
                height: 72,
                fontSize: '2rem',
                fontWeight: 700,
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
              }}
            >
              {watchedName ? watchedName.charAt(0).toUpperCase() : <UserPlus size={36} />}
            </Avatar>
            <Box sx={{ textAlign: { xs: 'center', sm: 'left' } }}>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 0.5, letterSpacing: '-0.02em' }}>
                Register Staff
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Onboard a new employee. They will be assigned a role and linked to your company.
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 4 }} />

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Full Name"
                  placeholder="Enter employee's full name"
                  error={!!errors.full_name}
                  helperText={errors.full_name?.message}
                  {...register('full_name')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Role"
                  placeholder="e.g. STAFF, MANAGER, Sales, HR"
                  error={!!errors.role}
                  helperText={errors.role?.message}
                  {...register('role')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Email Address"
                  placeholder="employee@company.com"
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
                  placeholder="e.g. 9876543210"
                  error={!!errors.phone}
                  helperText={errors.phone?.message}
                  {...register('phone')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12}>
                <PasswordField
                  label="Password"
                  placeholder="Define a secure login password"
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  {...register('password')}
                  disabled={loading}
                />
                <PasswordStrengthMeter password={watchedPassword} />
              </Grid>

              <Grid size={12}>
                <PasswordField
                  label="Confirm Password"
                  placeholder="Confirm password"
                  error={!!errors.confirm_password}
                  helperText={errors.confirm_password?.message}
                  {...register('confirm_password')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12} sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                <SecondaryButton onClick={() => navigate('/users')} disabled={loading}>
                  Cancel
                </SecondaryButton>
                <PrimaryButton type="submit" loading={loading}>
                  Register Staff Member
                </PrimaryButton>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Paper>
    </Box>
  );
};
