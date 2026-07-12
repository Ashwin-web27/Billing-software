import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Box,
  Typography,
  Paper,
  CardContent,
  FormControlLabel,
  Checkbox,
  Link,
} from '@mui/material';
import { Package } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { InputField, PasswordField } from '../components/Input';
import { PrimaryButton } from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import type { TokenResponse } from '../types/auth';
import { getDefaultVisiblePage } from '../constants/visiblePages';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
});


type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showSuccess, showError } = useSnackbar();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      // FastAPI login expects x-www-form-urlencoded format
      const formData = new URLSearchParams();
      formData.append('username', values.email.trim());
      formData.append('password', values.password);

      const response = await apiClient.post<TokenResponse>('/api/v1/auth/login', formData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      // Login helper sets tokens and company context
      await login(response.data, values.rememberMe);

      showSuccess(`Welcome back, ${response.data.user.full_name}!`);
      navigate(getDefaultVisiblePage(response.data.user));
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Invalid email address or password.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout illustrationType="login">
      <Paper
        elevation={0}
        sx={{
          borderRadius: '24px',
          overflow: 'hidden',
          backgroundColor: (t) => t.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.6)' : 'rgba(255, 255, 255, 0.7)',
          backdropFilter: 'blur(16px)',
          border: '1px solid',
          borderColor: (t) => t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.5)',
          boxShadow: (t) => t.palette.mode === 'dark' ? '0 16px 40px rgba(0,0,0,0.5)' : '0 16px 40px rgba(37,99,235,0.08)',
        }}
      >
        <CardContent sx={{ p: 4 }}>
          {/* Brand/Welcome Header */}
          <Box sx={{ mb: 4, textAlign: 'center' }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                mx: 'auto',
                mb: 2.5,
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)',
              }}
            >
              <Package size={24} strokeWidth={2.5} />
            </Box>
            <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
              Welcome Back
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Sign in to manage your invoicing and stock ledger.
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
              autoComplete="username"
            />

            <PasswordField
              label="Password"
              placeholder="Enter password"
              error={!!errors.password}
              helperText={errors.password?.message}
              {...register('password')}
              disabled={loading}
              autoComplete="current-password"
            />

            {/* Remember Me / Forgot Password */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mt: 1.5,
                mb: 3,
              }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    color="primary"
                    {...register('rememberMe')}
                    disabled={loading}
                  />
                }
                label={
                  <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 650 }}>
                    Remember Me
                  </Typography>
                }
              />
              <Link
                component={RouterLink}
                to="/forgot-password"
                variant="body2"
                color="primary"
                sx={{ fontWeight: 650, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
              >
                Forgot Password?
              </Link>
            </Box>

            <PrimaryButton type="submit" fullWidth size="large" loading={loading}>
              Sign In
            </PrimaryButton>
          </form>

          {/* Setup Redirect Link */}
          <Box sx={{ mt: 3.5, textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              Don't have an account?{' '}
              <Link
                component={RouterLink}
                to="/setup"
                color="primary"
                sx={{ fontWeight: 700, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
              >
                Register Company
              </Link>
            </Typography>
          </Box>
        </CardContent>
      </Paper>
    </AuthLayout>
  );
};
