import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Box, Typography, Paper, CardContent, Grid, Divider } from '@mui/material';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { PasswordField } from '../components/Input';
import { PrimaryButton, SecondaryButton } from '../components/Button';
import { PasswordStrengthMeter } from '../components/PasswordMeter';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import { checkPasswordStrength } from '../utils/password';

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Current Password is required'),
    password: z.string().min(8, 'New password must be at least 8 characters long'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'New passwords do not match',
    path: ['confirm_password'],
  })
  .refine((data) => checkPasswordStrength(data.password).score === 5, {
    message: 'Password does not meet all safety requirements',
    path: ['password'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useSnackbar();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onChange',
    defaultValues: { current_password: '', password: '', confirm_password: '' },
  });

  const watchedPassword = watch('password', '');

  const onSubmit = async (values: ChangePasswordValues) => {
    setLoading(true);
    try {
      await apiClient.post('/api/v1/auth/change-password', {
        current_password: values.current_password,
        new_password: values.password,
      });

      showSuccess('Your password has been changed successfully!');
      reset();
      navigate('/dashboard');
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to change password. Please verify current password.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 580, mx: 'auto', mt: { xs: 1, sm: 3 } }}>
      {/* Back button */}
      <SecondaryButton
        startIcon={<ArrowLeft size={16} />}
        onClick={() => navigate('/dashboard')}
        sx={{ mb: 2, py: 1, px: 2, borderRadius: '12px' }}
      >
        Back to Dashboard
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, mb: 4 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '12px',
                backgroundColor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
              }}
            >
              <KeyRound size={22} />
            </Box>
            <Box>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 0.5, letterSpacing: '-0.02em' }}>
                Change Password
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Protect your account by regularly rotating your credential.
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 4 }} />

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Grid container spacing={2.5}>
              <Grid size={12}>
                <PasswordField
                  label="Current Password"
                  placeholder="Enter current password"
                  error={!!errors.current_password}
                  helperText={errors.current_password?.message}
                  {...register('current_password')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12}>
                <PasswordField
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  {...register('password')}
                  disabled={loading}
                />
                <PasswordStrengthMeter password={watchedPassword} />
              </Grid>

              <Grid size={12}>
                <PasswordField
                  label="Confirm New Password"
                  placeholder="Repeat new password"
                  error={!!errors.confirm_password}
                  helperText={errors.confirm_password?.message}
                  {...register('confirm_password')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12} sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                <SecondaryButton onClick={() => navigate('/dashboard')} disabled={loading}>
                  Cancel
                </SecondaryButton>
                <PrimaryButton type="submit" loading={loading}>
                  Update Password
                </PrimaryButton>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Paper>
    </Box>
  );
};
