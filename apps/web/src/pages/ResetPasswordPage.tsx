import React, { useState } from 'react';
import { useSearchParams, Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Box, Typography, Paper, CardContent, Link } from '@mui/material';
import { KeyRound, ShieldCheck, AlertTriangle, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { PasswordField } from '../components/Input';
import { PrimaryButton } from '../components/Button';
import { PasswordStrengthMeter } from '../components/PasswordMeter';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import { checkPasswordStrength } from '../utils/password';
import { motion } from 'framer-motion';

const resetPasswordSchema = z
  .object({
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

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { showSuccess, showError } = useSnackbar();

  
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const token = searchParams.get('token');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onChange',
    defaultValues: { password: '', confirm_password: '' },
  });

  const watchedPassword = watch('password', '');

  const onSubmit = async (values: ResetPasswordValues) => {
    if (!token) {
      showError('Missing security reset token. Please request a new link.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.post('/api/v1/auth/reset-password', {
        token: token,
        new_password: values.password,
      });
      showSuccess('Password reset successful! Please log in.');
      setCompleted(true);
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to reset password. The link may have expired.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <Paper
        elevation={4}
        sx={{
          borderRadius: '18px',
          overflow: 'hidden',
          backgroundColor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: (t) => t.shadows[4],
        }}
      >
        <CardContent sx={{ p: 4 }}>
          {!token ? (
            /* MISSING TOKEN ERROR STATE */
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <Box sx={{ color: 'warning.main', display: 'flex', justifyContent: 'center', mb: 2.5 }}>
                <AlertTriangle size={64} strokeWidth={1.5} />
              </Box>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1.5, letterSpacing: '-0.02em' }}>
                Invalid Reset Link
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                This recovery link is invalid, incomplete, or missing a security token parameter. Please request a new link.
              </Typography>
              <PrimaryButton component={RouterLink} to="/forgot-password" fullWidth>
                Request New Link
              </PrimaryButton>
            </Box>
          ) : completed ? (
            /* PASSWORD RESET SUCCESS STATE */
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                <Box sx={{ color: 'success.main', display: 'flex', justifyContent: 'center', mb: 2.5 }}>
                  <ShieldCheck size={64} strokeWidth={1.5} />
                </Box>
              </motion.div>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1.5, letterSpacing: '-0.02em' }}>
                Password Updated
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                Your password has been successfully rotated and registered. You may now sign in using your new credentials.
              </Typography>
              <PrimaryButton component={RouterLink} to="/login" fullWidth>
                Proceed to Login
              </PrimaryButton>
            </Box>
          ) : (
            /* CHANGE CREDENTIALS FORM */
            <Box>
              <Box sx={{ mb: 3.5, textAlign: 'center' }}>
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
                    mx: 'auto',
                    mb: 2.5,
                    opacity: 0.9,
                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                  }}
                >
                  <KeyRound size={22} />
                </Box>
                <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
                  Reset Password
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Define a new secure password for your SME operator profile.
                </Typography>
              </Box>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <PasswordField
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  {...register('password')}
                  disabled={loading}
                />
                <PasswordStrengthMeter password={watchedPassword} />

                <PasswordField
                  label="Confirm New Password"
                  placeholder="Repeat new password"
                  error={!!errors.confirm_password}
                  helperText={errors.confirm_password?.message}
                  {...register('confirm_password')}
                  disabled={loading}
                />

                <Box sx={{ mt: 3.5 }}>
                  <PrimaryButton type="submit" fullWidth size="large" loading={loading}>
                    Reset Password
                  </PrimaryButton>
                </Box>
              </form>

              <Box sx={{ mt: 3, textAlign: 'center' }}>
                <Link
                  component={RouterLink}
                  to="/login"
                  variant="body2"
                  color="primary"
                  sx={{
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1,
                    '&:hover': { textDecoration: 'underline' },
                  }}
                >
                  <ArrowLeft size={14} /> Back to Login
                </Link>
              </Box>
            </Box>
          )}
        </CardContent>
      </Paper>
    </AuthLayout>
  );
};
