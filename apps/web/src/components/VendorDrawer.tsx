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
import { X, Phone, Globe, MapPin, CreditCard, Calendar, FileText, CheckCircle2 } from 'lucide-react';
import type { Vendor } from '../types/vendor';

interface VendorDrawerProps {
  vendor: Vendor | null;
  open: boolean;
  onClose: () => void;
}

export const VendorDrawer: React.FC<VendorDrawerProps> = ({ vendor, open, onClose }) => {
  if (!vendor) return null;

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
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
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
            Vendor Profile Details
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
              {vendor.vendor_name.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography variant="h4" noWrap sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {vendor.vendor_name}
                </Typography>
                {vendor.preferred_vendor && (
                  <Chip
                    icon={<CheckCircle2 size={12} color="#10B981" />}
                    label="Preferred"
                    size="small"
                    sx={{
                      bgcolor: 'rgba(16, 185, 129, 0.1)',
                      color: '#10B981',
                      fontWeight: 700,
                      border: 'none',
                    }}
                  />
                )}
              </Box>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Chip
                  label={vendor.vendor_code}
                  size="small"
                  sx={{ fontWeight: 700, borderRadius: '6px' }}
                />
                <Chip
                  label={vendor.status}
                  color={getStatusColor(vendor.status)}
                  size="small"
                  sx={{ fontWeight: 700, borderRadius: '6px' }}
                />
                <Chip
                  label={vendor.vendor_type}
                  variant="outlined"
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
            <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.6)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Outstanding Balance
            </Typography>
            <Typography variant="h2" sx={{ fontWeight: 850, mt: 1, color: '#3B82F6' }}>
              ₹{Number(vendor.outstanding_balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </Typography>
            <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.1)' }} />
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.6)', display: 'block' }}>Opening Balance</Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  ₹{Number(vendor.opening_balance).toLocaleString('en-IN')}
                </Typography>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.6)', display: 'block' }}>Credit Days</Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {vendor.credit_days} Days
                </Typography>
              </Grid>
            </Grid>
          </Paper>

          {/* Details Sections */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
            {/* General Info Section */}
            <Box>
              <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1.5 }}>
                General Information
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Business Name</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.business_name || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Contact Person</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.contact_person || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>GSTIN</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>{vendor.gstin || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>PAN</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>{vendor.pan || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>GST Treatment</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.gst_treatment || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>MSME Registered</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.msme_registered ? 'Yes' : 'No'}</Typography>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Contact Details Section */}
            <Box>
              <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1.5 }}>
                Contact & Communication
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Phone size={16} />
                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Primary Phone</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.phone || 'N/A'}</Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Phone size={16} />
                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Alternate Phone</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.alternate_phone || 'N/A'}</Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Email Address</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.email || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 12 }} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Globe size={16} />
                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Website</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main', textDecoration: 'none' }}>
                      {vendor.website ? (
                        <a href={vendor.website.startsWith('http') ? vendor.website : `https://${vendor.website}`} target="_blank" rel="noopener noreferrer">
                          {vendor.website}
                        </a>
                      ) : 'N/A'}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Address Details Section */}
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <MapPin size={18} />
                <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Address Details
                </Typography>
              </Box>
              <Box sx={{ pl: 3 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.6 }}>
                  {vendor.address_line1}
                  {vendor.address_line2 && `, ${vendor.address_line2}`}
                  <br />
                  {vendor.city}
                  {vendor.district && `, ${vendor.district}`}
                  <br />
                  {vendor.state} - {vendor.pincode}
                  <br />
                  {vendor.country}
                </Typography>
              </Box>
            </Box>

            <Divider />

            {/* Bank Details Section */}
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <CreditCard size={18} />
                <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Bank Account Details
                </Typography>
              </Box>
              <Grid container spacing={2} sx={{ pl: 3 }}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Account Holder</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.account_holder_name || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Bank Name</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.bank_name || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Account Number</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>{vendor.account_number || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>IFSC Code</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>{vendor.ifsc_code || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Branch Name</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.branch_name || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>UPI ID</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.upi_id || 'N/A'}</Typography>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Other Business Info */}
            <Box>
              <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1.5 }}>
                Business Details
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Supply Category</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.supply_category || 'N/A'}</Typography>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Payment Terms</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{vendor.payment_terms || 'N/A'}</Typography>
                </Grid>
              </Grid>
            </Box>

            {vendor.notes && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1 }}>
                    Notes
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: 'text.secondary' }}>
                    {vendor.notes}
                  </Typography>
                </Box>
              </>
            )}

            {vendor.internal_notes && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1 }}>
                    Internal Notes
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: 'text.secondary' }}>
                    {vendor.internal_notes}
                  </Typography>
                </Box>
              </>
            )}
          </Box>
        </Box>

        {/* Drawer Footer (Audit details) */}
        <Box sx={{ p: 3, bgcolor: 'grey.50', borderTop: '1px solid', borderColor: 'divider' }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Calendar size={14} />
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Created On</Typography>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>{formatDate(vendor.created_at)}</Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <FileText size={14} />
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Last Updated</Typography>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>{formatDate(vendor.updated_at)}</Typography>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </Drawer>
  );
};
