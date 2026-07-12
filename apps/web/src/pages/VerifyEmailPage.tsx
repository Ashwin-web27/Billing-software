import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { Box, Typography, Paper, CardContent, CircularProgress, Link } from '@mui/material';
import { ShieldCheck, ShieldAlert, ArrowLeft, RefreshCw } from 'lucide-react';

import { AuthLayout } from '../layouts/AuthLayout';
import { InputField } from '../components/Input';
import { PrimaryButton } from '../components/Button';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const resendSchema = z.object({
  email: z.string().email('Invalid email address'),
});

type ResendFormValues = z.infer<typeof resendSchema>;

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showSuccess, showError } = useSnackbar();

  const [verifying, setVerifying] = useState(true);
  const [status, setStatus] = useState<'success' | 'error' | 'idle'>('idle');
  const [resending, setResending] = useState(false);

  const token = searchParams.get('token');
  const hasCalled = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResendFormValues>({
    resolver: zodResolver(resendSchema),
    defaultValues: { email: '' },
  });

  const performVerification = async (verifyToken: string) => {
    try {
      await apiClient.post('/api/v1/auth/verify-email', { token: verifyToken });
      showSuccess('Your email address has been verified successfully!');
      setStatus('success');
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Email verification failed. The link may have expired.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
      setStatus('error');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (token && !hasCalled.current) {
      hasCalled.current = true;
      performVerification(token);
    } else if (!token) {
      setVerifying(false);
      setStatus('idle');
    }
  }, [token]);

  const onResend = async (values: ResendFormValues) => {
    setResending(true);
    try {
      await apiClient.post('/api/v1/auth/send-verification', {
        email: values.email.trim(),
      });
      showSuccess('A fresh email verification link has been sent!');
      navigate('/login');
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to dispatch verification email.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setResending(false);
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
        <CardContent sx={{ p: 4, textAlign: 'center' }}>
          {verifying ? (
            /* VERIFICATION IN-PROGRESS STATE */
            <Box sx={{ py: 4 }}>
              <CircularProgress size={48} thickness={4} sx={{ mb: 3 }} />
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
                Verifying Email
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Communicating with authorization service, please wait...
              </Typography>
            </Box>
          ) : status === 'success' ? (
            /* VERIFICATION SUCCESS STATE */
            <Box sx={{ py: 2 }}>
              <Box sx={{ color: 'success.main', display: 'flex', justifyContent: 'center', mb: 2.5 }}>
                <ShieldCheck size={64} strokeWidth={1.5} />
              </Box>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1.5, letterSpacing: '-0.02em' }}>
                Email Verified!
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                Your email address has been successfully validated. You now have full operational privileges.
              </Typography>
              <PrimaryButton component={RouterLink} to="/login" fullWidth>
                Back to Login
              </PrimaryButton>
            </Box>
          ) : (
            /* LINK EXPIRED / ERROR STATE (RESEND TRIGGER) */
            <Box>
              <Box sx={{ color: 'error.main', display: 'flex', justifyContent: 'center', mb: 2.5 }}>
                <ShieldAlert size={64} strokeWidth={1.5} />
              </Box>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
                Verification Failed
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                {token
                  ? 'This verification token is expired, invalid, or already resolved.'
                  : 'No email verification token was provided in the parameters.'}{' '}
                Enter your account email to dispatch a fresh verification link.
              </Typography>

              <form onSubmit={handleSubmit(onResend)} noValidate>
                <InputField
                  label="Registered Email"
                  placeholder="e.g. name@company.com"
                  type="email"
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  {...register('email')}
                  disabled={resending}
                />

                <Box sx={{ mt: 3 }}>
                  <PrimaryButton type="submit" fullWidth loading={resending} startIcon={<RefreshCw size={16} />}>
                    Resend Verification Link
                  </PrimaryButton>
                </Box>
              </form>

              <Box sx={{ mt: 3 }}>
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
