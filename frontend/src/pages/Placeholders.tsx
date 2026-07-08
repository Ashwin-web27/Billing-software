import React from 'react';
import { Box, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Plus, UserPlus } from 'lucide-react';
import { PremiumCard } from '../components/Display';
import { useAuth } from '../hooks/useAuth';


// dashboard
export const DashboardPage: React.FC = () => {
  const { user, company } = useAuth();
  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.03em' }}>
          Welcome back, {user?.full_name}!
        </Typography>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>
          Here is what is happening at {company?.company_name || 'your company'} today.
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 3, mb: 4 }}>
        <PremiumCard hoverEffect sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Active Products</Typography>
          <Typography variant="h3" sx={{ mt: 1.5, mb: 0.5, fontWeight: 800 }}>124</Typography>
          <Typography variant="caption" color="success.main">System Synced</Typography>
        </PremiumCard>
        <PremiumCard hoverEffect sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Total Customers</Typography>
          <Typography variant="h3" sx={{ mt: 1.5, mb: 0.5, fontWeight: 800 }}>86</Typography>
          <Typography variant="caption" color="success.main">+12 new this month</Typography>
        </PremiumCard>
        <PremiumCard hoverEffect sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Invoices Generated</Typography>
          <Typography variant="h3" sx={{ mt: 1.5, mb: 0.5, fontWeight: 800 }}>342</Typography>
          <Typography variant="caption" color="info.main">28 Pending Payment</Typography>
        </PremiumCard>
        <PremiumCard hoverEffect sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>GST Collected</Typography>
          <Typography variant="h3" sx={{ mt: 1.5, mb: 0.5, fontWeight: 800 }}>₹4.2L</Typography>
          <Typography variant="caption" color="text.secondary">CGST + SGST Splits</Typography>
        </PremiumCard>
      </Box>
    </Box>
  );
};

// products
export const ProductsPage: React.FC = () => {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>Products</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>Manage your product inventory and HSN details.</Typography>
        </Box>
        <Button variant="contained" startIcon={<Plus size={18} />} sx={{ borderRadius: '12px' }}>
          Add Product
        </Button>
      </Box>
      <PremiumCard sx={{ p: 3 }}>
        <Typography variant="body1" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
          Product table listing placeholder.
        </Typography>
      </PremiumCard>
    </Box>
  );
};

// customers
export const CustomersPage: React.FC = () => {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>Customers</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>Maintain your directory of SME buyers and clients.</Typography>
        </Box>
        <Button variant="contained" startIcon={<Plus size={18} />} sx={{ borderRadius: '12px' }}>
          Add Customer
        </Button>
      </Box>
      <PremiumCard sx={{ p: 3 }}>
        <Typography variant="body1" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
          Customer directory listing placeholder.
        </Typography>
      </PremiumCard>
    </Box>
  );
};

// vendors
export const VendorsPage: React.FC = () => {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>Vendors</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>Manage supplier credentials and PAN profiles.</Typography>
        </Box>
        <Button variant="contained" startIcon={<Plus size={18} />} sx={{ borderRadius: '12px' }}>
          Add Vendor
        </Button>
      </Box>
      <PremiumCard sx={{ p: 3 }}>
        <Typography variant="body1" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
          Vendor listing placeholder.
        </Typography>
      </PremiumCard>
    </Box>
  );
};

// reports
export const ReportsPage: React.FC = () => {
  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>Reports</Typography>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>Export GSTR files and view tax summaries.</Typography>
      </Box>
      <PremiumCard sx={{ p: 3 }}>
        <Typography variant="body1" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
          Tax and financial audit reports visualization placeholder.
        </Typography>
      </PremiumCard>
    </Box>
  );
};

// company settings
export const CompanySettingsPage: React.FC = () => {
  const { company } = useAuth();
  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>Company Settings</Typography>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>Maintain details, GSTIN, PAN, and address metrics.</Typography>
      </Box>
      <PremiumCard sx={{ p: 3, maxWidth: 600 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Company Profile</Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr' }}>
            <Typography variant="subtitle2" color="text.secondary">Name:</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{company?.company_name}</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr' }}>
            <Typography variant="subtitle2" color="text.secondary">GSTIN:</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{company?.gstin}</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr' }}>
            <Typography variant="subtitle2" color="text.secondary">PAN:</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{company?.pan}</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr' }}>
            <Typography variant="subtitle2" color="text.secondary">Contact Phone:</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{company?.phone}</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr' }}>
            <Typography variant="subtitle2" color="text.secondary">Address:</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {company?.address}, {company?.city}, {company?.state} - {company?.pincode}
            </Typography>
          </Box>
        </Box>
      </PremiumCard>
    </Box>
  );
};

// user management
export const UserManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>User Management</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>Authorize staff members and assign console permissions.</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<UserPlus size={18} />}
          onClick={() => navigate('/users/register')}
          sx={{ borderRadius: '12px' }}
        >
          Register Staff
        </Button>
      </Box>
      
      <TableContainer component={Paper} sx={{ borderRadius: '18px', border: '1px solid', borderColor: 'divider', boxShadow: 'none' }}>
        <Table aria-label="user directory table">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell sx={{ fontWeight: 650 }}>{user?.full_name} (You)</TableCell>
              <TableCell>{user?.email}</TableCell>
              <TableCell>
                <Chip label={user?.role} color="primary" size="small" sx={{ fontWeight: 750 }} />
              </TableCell>
              <TableCell>
                <Chip label="ACTIVE" color="success" size="small" sx={{ fontWeight: 750 }} />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
