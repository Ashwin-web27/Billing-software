import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Box, Typography, Grid, Paper, CardContent, Divider, Link } from '@mui/material';
import { Building2, User, Package } from 'lucide-react';

import { AuthLayout } from '../layouts/AuthLayout';
import { InputField, PasswordField } from '../components/Input';
import { PrimaryButton } from '../components/Button';
import { PasswordStrengthMeter } from '../components/PasswordMeter';
import { useSnackbar } from '../components/Feedback';
import { apiClient } from '../api/client';
import { checkPasswordStrength } from '../utils/password';

// Regex patterns matching FastAPI backend exactly
const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z\d]$/;
const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;
const PINCODE_REGEX = /^\d{6}$/;
const PHONE_REGEX = /^\d{10,15}$/;

const setupSchema = z
  .object({
    company_name: z.string().min(1, 'Company Name is required').max(255),
    gstin: z.string().toUpperCase().regex(GSTIN_REGEX, 'Invalid Indian GSTIN format (e.g. 27AAAAA1111A1Z1)'),
    pan: z.string().toUpperCase().regex(PAN_REGEX, 'Invalid Indian PAN format (e.g. AAAAA1111A)'),
    address: z.string().min(5, 'Address must be at least 5 characters long'),
    city: z.string().min(1, 'City is required').max(100),
    state: z.string().min(1, 'State is required').max(100),
    pincode: z.string().regex(PINCODE_REGEX, 'Pincode must be exactly 6 digits'),
    phone: z.string().regex(PHONE_REGEX, 'Company Phone must be 10-15 digits'),
    company_email: z.string().email('Invalid email address'),
    
    admin_name: z.string().min(1, 'Administrator Name is required').max(255),
    admin_email: z.string().email('Invalid administrator email'),
    admin_phone: z.string().regex(PHONE_REGEX, 'Admin Phone must be 10-15 digits').optional().or(z.literal('')),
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

type SetupFormValues = z.infer<typeof setupSchema>;

export const SetupPage: React.FC = () => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useSnackbar();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    mode: 'onChange',
    defaultValues: {
      company_name: '',
      gstin: '',
      pan: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      phone: '',
      company_email: '',
      admin_name: '',
      admin_email: '',
      admin_phone: '',
      password: '',
      confirm_password: '',
    },
  });

  const watchedPassword = watch('password', '');

  const onSubmit = async (values: SetupFormValues) => {
    setLoading(true);
    try {
      // Clean up fields before submission
      const payload = {
        company_name: values.company_name,
        gstin: values.gstin.trim(),
        pan: values.pan.trim(),
        address: values.address,
        city: values.city,
        state: values.state,
        pincode: values.pincode.trim(),
        phone: values.phone.trim(),
        company_email: values.company_email.trim(),
        admin_name: values.admin_name,
        admin_email: values.admin_email.trim(),
        admin_phone: values.admin_phone ? values.admin_phone.trim() : null,
        password: values.password,
      };

      await apiClient.post('/api/v1/setup/', payload);
      showSuccess('Application initialized successfully! Please sign in.');
      navigate('/login');
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'First-time setup failed. Check form fields.';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout illustrationType="setup">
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
              Register Company
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Initialize your company profile and administrative account.
            </Typography>
          </Box>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Grid container spacing={2}>
              {/* COMPANY SECTION HEADER */}
              <Grid size={12} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Building2 size={18} style={{ opacity: 0.8 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                  Company Profile
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Company Name"
                  placeholder="e.g. Acme Tech Solutions"
                  error={!!errors.company_name}
                  helperText={errors.company_name?.message}
                  {...register('company_name')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Company Email"
                  placeholder="billing@company.com"
                  type="email"
                  error={!!errors.company_email}
                  helperText={errors.company_email?.message}
                  {...register('company_email')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="GSTIN"
                  placeholder="e.g. 27AAAAA1111A1Z1"
                  error={!!errors.gstin}
                  helperText={errors.gstin?.message}
                  {...register('gstin')}
                  disabled={loading}
                  slotProps={{ htmlInput: { style: { textTransform: 'uppercase' } } }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="PAN"
                  placeholder="e.g. AAAAA1111A"
                  error={!!errors.pan}
                  helperText={errors.pan?.message}
                  {...register('pan')}
                  disabled={loading}
                  slotProps={{ htmlInput: { style: { textTransform: 'uppercase' } } }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="Company Phone"
                  placeholder="10-15 digit number"
                  error={!!errors.phone}
                  helperText={errors.phone?.message}
                  {...register('phone')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <InputField
                  label="Address"
                  placeholder="Street address, business park..."
                  error={!!errors.address}
                  helperText={errors.address?.message}
                  {...register('address')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 2 }}>
                <InputField
                  label="City"
                  placeholder="City"
                  error={!!errors.city}
                  helperText={errors.city?.message}
                  {...register('city')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 2 }}>
                <InputField
                  label="State"
                  placeholder="State"
                  error={!!errors.state}
                  helperText={errors.state?.message}
                  {...register('state')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 2 }}>
                <InputField
                  label="Pincode"
                  placeholder="Pincode"
                  error={!!errors.pincode}
                  helperText={errors.pincode?.message}
                  {...register('pincode')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12} sx={{ my: 1.5 }}>
                <Divider />
              </Grid>

              {/* ADMIN ACCOUNT HEADER */}
              <Grid size={12} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <User size={18} style={{ opacity: 0.8 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                  Administrator Credentials
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="Admin Name"
                  placeholder="Full name of administrator"
                  error={!!errors.admin_name}
                  helperText={errors.admin_name?.message}
                  {...register('admin_name')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="Admin Email"
                  placeholder="admin@company.com"
                  type="email"
                  error={!!errors.admin_email}
                  helperText={errors.admin_email?.message}
                  {...register('admin_email')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <InputField
                  label="Admin Phone (Optional)"
                  placeholder="10-15 digit number"
                  error={!!errors.admin_phone}
                  helperText={errors.admin_phone?.message}
                  {...register('admin_phone')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <PasswordField
                  label="Password"
                  placeholder="Choose a strong password"
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  {...register('password')}
                  disabled={loading}
                />
                <PasswordStrengthMeter password={watchedPassword} />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <PasswordField
                  label="Confirm Password"
                  placeholder="Confirm password"
                  error={!!errors.confirm_password}
                  helperText={errors.confirm_password?.message}
                  {...register('confirm_password')}
                  disabled={loading}
                />
              </Grid>

              <Grid size={12} sx={{ mt: 3 }}>
                <PrimaryButton type="submit" fullWidth size="large" loading={loading}>
                  Register
                </PrimaryButton>
              </Grid>

              {/* Login Redirect Link */}
              <Grid size={12}>
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                  <Typography variant="caption" color="text.secondary">
                    Already have an account?{' '}
                    <Link
                      component={RouterLink}
                      to="/login"
                      color="primary"
                      sx={{ fontWeight: 700, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
                    >
                      Sign In Here
                    </Link>
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Paper>
    </AuthLayout>
  );
};
