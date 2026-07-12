import React, { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Box, Typography, Paper, CardContent, Link } from '@mui/material';
import { CheckCircle2, Mail, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { InputField } from '../components/Input';
import { PrimaryButton, SecondaryButton } from '../components/Button';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import { motion } from 'framer-motion';

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const ForgotPasswordPage: React.FC = () => {
  const { showError } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [targetEmail, setTargetEmail] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setLoading(true);
    try {
      await apiClient.post('/api/v1/auth/forgot-password', {
        email: values.email.trim(),
      });
      setTargetEmail(values.email.trim());
      setSubmitted(true);
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to trigger password recovery.';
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
          {submitted ? (
            /* SUCCESS STATE ANIMATION */
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                <Box sx={{ color: 'success.main', display: 'flex', justifyContent: 'center', mb: 2.5 }}>
                  <CheckCircle2 size={64} strokeWidth={1.5} />
                </Box>
              </motion.div>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1.5, letterSpacing: '-0.02em' }}>
                Check Your Email
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 4, px: 2 }}>
                We have dispatched a password recovery link to <strong>{targetEmail}</strong>. Please follow the instructions to secure your credential.
              </Typography>
              <SecondaryButton
                component={RouterLink}
                to="/login"
                fullWidth
                startIcon={<ArrowLeft size={16} />}
              >
                Back to Login
              </SecondaryButton>
            </Box>
          ) : (
            /* DISPATCH STATE FORM */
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
                  <Mail size={22} />
                </Box>
                <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
                  Forgot Password?
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  No worries! Enter your email and we'll dispatch a link to reset it.
                </Typography>
              </Box>

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <InputField
                  label="Email Address"
                  placeholder="e.g. name@company.com"
                  type="email"
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  {...register('email')}
                  disabled={loading}
                />

                <Box sx={{ mt: 3.5 }}>
                  <PrimaryButton type="submit" fullWidth size="large" loading={loading}>
                    Send Reset Link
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
