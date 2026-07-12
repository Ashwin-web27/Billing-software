import React from 'react';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Divider,
  Grid,
  Avatar,
  Chip,
  Paper,
} from '@mui/material';
import { X, Phone, Globe, MapPin, CreditCard, Calendar, FileText } from 'lucide-react';
import type { Customer } from '../types/customer';

interface CustomerDrawerProps {
  customer: Customer | null;
  open: boolean;
  onClose: () => void;
}

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({ customer, open, onClose }) => {
  if (!customer) return null;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    return status === 'ACTIVE' ? 'success' : 'default';
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: {
          style: {
            backdropFilter: 'blur(3px)',
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
          },
        },
        paper: {
          sx: {
            width: { xs: '100%', sm: 550 },
            borderRadius: { xs: 0, sm: '16px 0 0 16px' },
            boxShadow: '-8px 0 24px rgba(15, 23, 42, 0.08)',
          },
        },
      }}
    >
      <Box sx={{ h: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Drawer Header */}
        <Box
          sx={{
            p: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Customer Profile Details
          </Typography>
          <IconButton onClick={onClose} edge="end" sx={{ border: '1px solid', borderColor: 'divider' }}>
            <X size={18} />
          </IconButton>
        </Box>

        {/* Drawer Content */}
        <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {/* Avatar and Key Info */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
            <Avatar
              sx={{
                bgcolor: 'primary.main',
                width: 64,
                height: 64,
                fontSize: '1.5rem',
                fontWeight: 700,
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
              }}
            >
              {customer.customer_name.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h4" noWrap sx={{ fontWeight: 800, letterSpacing: '-0.02em', mb: 0.5 }}>
                {customer.customer_name}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Chip
                  label={customer.customer_code}
                  size="small"
                  sx={{ fontWeight: 700, borderRadius: '6px' }}
                />
                <Chip
                  label={customer.status}
                  color={getStatusColor(customer.status)}
                  size="small"
                  sx={{ fontWeight: 700, borderRadius: '6px' }}
                />
              </Box>
            </Box>
          </Box>

          {/* Outstanding Balance Premium Card */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
              color: '#FFFFFF',
              boxShadow: '0 8px 16px rgba(15,23,42,0.1)',
            }}
          >
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Outstanding Balance
            </Typography>
            <Typography variant="h2" sx={{ fontWeight: 850, mt: 1, color: '#3B82F6' }}>
              ₹{Number(customer.outstanding_balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </Typography>
            <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.1)' }} />
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Opening Balance</Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ₹{Number(customer.opening_balance).toLocaleString('en-IN')}
                </Typography>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Credit Limit</Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ₹{Number(customer.credit_limit).toLocaleString('en-IN')}
                </Typography>
              </Grid>
            </Grid>
          </Paper>

          {/* Profile Details Sections */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
            {/* Business Contact section */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Phone size={18} /> Contact Information
              </Typography>
              <Grid container spacing={2}>
                {customer.business_name && (
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="caption" color="text.secondary">Business Legal Name</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.business_name}</Typography>
                  </Grid>
                )}
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Primary Phone</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.phone || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Alternate Phone</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.alternate_phone || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Email Address</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.email || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Website</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.website || 'N/A'}</Typography>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* GST & Taxation */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <CreditCard size={18} /> Tax & GST Details
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">GSTIN</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main' }}>
                    {customer.gstin || 'Unregistered'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">PAN</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.pan || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Customer Type</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.customer_type}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Category</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.customer_category}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">GST Treatment</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.gst_treatment || 'Regular'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Reverse Charge Enabled</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.reverse_charge ? 'Yes' : 'No'}</Typography>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Address */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <MapPin size={18} /> Addresses
              </Typography>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Billing Address</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {customer.billing_address_line1}
                    {customer.billing_address_line2 && `, ${customer.billing_address_line2}`}
                    <br />
                    {customer.billing_city}
                    {customer.billing_district && `, ${customer.billing_district}`}
                    <br />
                    {customer.billing_state} - {customer.billing_pincode}
                    <br />
                    {customer.billing_country}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Shipping Address</Typography>
                  {customer.same_as_billing ? (
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                      Same as billing address
                    </Typography>
                  ) : (
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {customer.shipping_address_line1}
                      {customer.shipping_address_line2 && `, ${customer.shipping_address_line2}`}
                      <br />
                      {customer.shipping_city}
                      {customer.shipping_district && `, ${customer.shipping_district}`}
                      <br />
                      {customer.shipping_state} - {customer.shipping_pincode}
                      <br />
                      {customer.shipping_country}
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Financial Terms */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Globe size={18} /> Financial Settings & Terms
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Credit Terms</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.credit_days} Days</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Payment Terms</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{customer.payment_terms || 'N/A'}</Typography>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Placeholders for Future Modules */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <FileText size={18} /> Module Activity Linkages
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Paper variant="outlined" sx={{ p: 2, textAlign: 'center', borderRadius: '12px' }}>
                    <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.disabled' }}>-</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Invoices Generated</Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Paper variant="outlined" sx={{ p: 2, textAlign: 'center', borderRadius: '12px' }}>
                    <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.disabled' }}>-</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Quotations Created</Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Box>

            {/* Public/Internal Notes */}
            {(customer.notes || customer.internal_notes) && (
              <>
                <Divider />
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Notes</Typography>
                  {customer.notes && (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" color="text.secondary">Public Notes</Typography>
                      <Typography variant="body2" sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                        {customer.notes}
                      </Typography>
                    </Box>
                  )}
                  {customer.internal_notes && (
                    <Box>
                      <Typography variant="caption" color="warning.main">Internal Notes (Private)</Typography>
                      <Typography variant="body2" sx={{ p: 1.5, bgcolor: 'warning.light', color: 'warning.dark', borderRadius: '8px', opacity: 0.85 }}>
                        {customer.internal_notes}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </>
            )}

            <Divider />

            {/* Audit Trail info */}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Calendar size={18} /> Audit Ledger & Logs
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Created On</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(customer.created_at)}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" color="text.secondary">Last Updated</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(customer.updated_at)}</Typography>
                </Grid>
              </Grid>
            </Box>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
};
