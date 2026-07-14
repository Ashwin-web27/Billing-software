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
} from '@mui/material';
import { X, Mail, Shield, UserCheck, Calendar, Clock } from 'lucide-react';
import type { User } from '../types/auth';

interface UserDrawerProps {
  user: User | null;
  open: boolean;
  onClose: () => void;
}

export const UserDrawer: React.FC<UserDrawerProps> = ({ user, open, onClose }) => {
  if (!user) return null;

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string) => {
    return status === 'ACTIVE' ? 'success' : 'default';
  };

  const getRoleChipColor = (role: string) => {
    switch (role.toUpperCase()) {
      case 'ADMIN':
        return 'error';
      case 'MANAGER':
        return 'secondary';
      case 'ACCOUNTANT':
        return 'info';
      case 'STAFF':
      default:
        return 'default';
    }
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
            width: { xs: '100%', sm: 450 },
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
            User Account Details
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
              {user.full_name.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h4" noWrap sx={{ fontWeight: 800, letterSpacing: '-0.02em', mb: 0.5 }}>
                {user.full_name}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip
                  label={user.role}
                  size="small"
                  color={getRoleChipColor(user.role)}
                  sx={{ fontWeight: 750, borderRadius: '6px' }}
                />
                <Chip
                  label={user.status}
                  color={getStatusColor(user.status)}
                  size="small"
                  sx={{ fontWeight: 750, borderRadius: '6px' }}
                />
              </Box>
            </Box>
          </Box>

          <Divider />

          {/* Contact Details */}
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Mail size={18} color="#2563EB" /> Contact Info
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" color="text.secondary">Email Address</Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>{user.email}</Typography>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" color="text.secondary">Phone Number</Typography>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>{user.phone || 'Not Provided'}</Typography>
              </Grid>
            </Grid>
          </Box>

          <Divider />

          {/* Role & Permissions */}
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Shield size={18} color="#2563EB" /> Role & Authority
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" color="text.secondary">Assigned Console Role</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                  <UserCheck size={16} />
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {user.role} Privilege Level
                  </Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" color="text.secondary">Scope</Typography>
                <Typography variant="body2" color="text.secondary">
                  {user.role.toUpperCase() === 'ADMIN'
                    ? 'Full administrative control over billing, products, staff management, and configurations.'
                    : user.role.toUpperCase() === 'MANAGER'
                    ? 'Access to manage products, customers, vendors, and view standard reports.'
                    : user.role.toUpperCase() === 'ACCOUNTANT'
                    ? 'Access to invoices, reports, payments, and financial settings.'
                    : 'Access to billing screen, customers list, and standard daily sales logs.'}
                </Typography>
              </Grid>
            </Grid>
          </Box>

          <Divider />

          {/* Metadata / Timeline */}
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Calendar size={18} color="#2563EB" /> Account Timeline
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Clock size={12} /> Registered On
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {formatDate((user as any).created_at)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Clock size={12} /> Last Updated
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {formatDate((user as any).updated_at)}
                </Typography>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
};
