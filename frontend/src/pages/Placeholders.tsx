import React from 'react';
import { Box, Typography } from '@mui/material';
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
