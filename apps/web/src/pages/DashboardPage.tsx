import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Avatar,
  Stack,
  Button,
  Divider,
  LinearProgress,
  Chip,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  IndianRupee,
  Users,
  Building,
  AlertTriangle,
  FileText,
  CreditCard,
  Plus,
  ArrowRight,
  Sparkles,
  CheckCircle,
} from 'lucide-react';
import { useDashboard } from '../hooks/useDashboard';
import { PremiumCard } from '../components/Display';
import { useAuth } from '../hooks/useAuth';
import { motion } from 'framer-motion';

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
  }).format(amount);

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, company } = useAuth();
  const { data: metrics, isLoading, isError } = useDashboard();

  if (isLoading) {
    return (
      <Box sx={{ width: '100%', mt: 4 }}>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>Loading ERP Analytics Dashboard...</Typography>
        <LinearProgress />
      </Box>
    );
  }

  if (isError || !metrics) {
    return (
      <PremiumCard sx={{ p: 4, textAlign: 'center', borderColor: 'error.light' }}>
        <AlertTriangle size={48} style={{ color: 'red', marginBottom: '16px' }} />
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Error loading metrics</Typography>
        <Typography variant="body2" color="text.secondary">Could not fetch ERP metrics from database. Please verify backend connection.</Typography>
      </PremiumCard>
    );
  }

  // Calculate some derivations
  const profitabilityRate = metrics.monthly_revenue > 0 
    ? Math.round((metrics.monthly_profit / metrics.monthly_revenue) * 100)
    : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Welcome Banner */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.03em' }}>
            Welcome back, {user?.full_name}!
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Here is the live operational summary for <b>{company?.company_name || 'your enterprise'}</b> today.
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Sparkles size={14} style={{ color: '#EAB308' }} /> Auto-syncing live PostgreSQL metrics
        </Typography>
      </Box>

      {/* Main KPI metrics */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, position: 'relative', overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Today's Sales</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {formatCurrency(metrics.today_sales)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><TrendingUp size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Total invoices generated today
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Payments Received</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {formatCurrency(metrics.today_payments_received)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'primary.light', color: 'primary.dark', p: 1 }}><CreditCard size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Collection ledger entries logged today
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Today's Purchases</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {formatCurrency(metrics.today_purchases)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'warning.light', color: 'warning.dark', p: 1 }}><ShoppingBag size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Purchase orders sent to vendors today
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Today's Expenses</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {formatCurrency(metrics.today_expenses)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'error.light', color: 'error.dark', p: 1 }}><TrendingDown size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Overheads, rent & utilities logged today
            </Typography>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Quotation KPI metrics */}
      <Typography variant="h6" sx={{ fontWeight: 800, mt: 3, mb: 1 }}>Quotation Conversion Analytics</Typography>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Total Quotations</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {metrics.total_quotations || 0}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'primary.light', color: 'primary.dark', p: 1 }}><FileText size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Accepted: {metrics.accepted_quotations || 0} | Pending: {metrics.pending_quotations || 0}
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Converted Quotations</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {metrics.converted_quotations || 0}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><CheckCircle size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Successfully promoted to Sales Invoices
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Conversion Rate</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {metrics.conversion_rate || '0.00'}%
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'secondary.light', color: 'secondary.dark', p: 1 }}><TrendingUp size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Quotations converted to invoices ratio
            </Typography>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Converted Revenue</Typography>
                <Typography variant="h4" sx={{ mt: 1.5, fontWeight: 800 }}>
                  {formatCurrency(metrics.revenue_from_quotations || 0)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'info.light', color: 'info.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Sales pipeline value captured
            </Typography>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Secondary Metrics & Quick Actions */}
      <Grid container spacing={3}>
        {/* Quick Shortcuts */}
        <Grid size={{ xs: 12, md: 4 }}>
          <PremiumCard sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Quick Actions</Typography>
            <Stack spacing={1.5}>
              <Button
                variant="outlined"
                fullWidth
                startIcon={<Plus size={16} />}
                endIcon={<ArrowRight size={14} style={{ marginLeft: 'auto' }} />}
                onClick={() => navigate('/invoices')}
                sx={{ justifyContent: 'flex-start', py: 1.5, borderRadius: '12px', borderStyle: 'dashed' }}
              >
                Create Sales Invoice
              </Button>
              <Button
                variant="outlined"
                fullWidth
                startIcon={<Plus size={16} />}
                endIcon={<ArrowRight size={14} style={{ marginLeft: 'auto' }} />}
                onClick={() => navigate('/purchase-orders')}
                sx={{ justifyContent: 'flex-start', py: 1.5, borderRadius: '12px', borderStyle: 'dashed' }}
              >
                Draft Purchase Order
              </Button>
              <Button
                variant="outlined"
                fullWidth
                startIcon={<Plus size={16} />}
                endIcon={<ArrowRight size={14} style={{ marginLeft: 'auto' }} />}
                onClick={() => navigate('/payments')}
                sx={{ justifyContent: 'flex-start', py: 1.5, borderRadius: '12px', borderStyle: 'dashed' }}
              >
                Record Payment
              </Button>
              <Button
                variant="outlined"
                fullWidth
                startIcon={<Plus size={16} />}
                endIcon={<ArrowRight size={14} style={{ marginLeft: 'auto' }} />}
                onClick={() => navigate('/expenses')}
                sx={{ justifyContent: 'flex-start', py: 1.5, borderRadius: '12px', borderStyle: 'dashed' }}
              >
                Log Overhead Expense
              </Button>
            </Stack>
          </PremiumCard>
        </Grid>

        {/* Dynamic Custom Chart View */}
        <Grid size={{ xs: 12, md: 8 }}>
          <PremiumCard sx={{ p: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Monthly Revenue vs Profit</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Monthly Revenue</Typography>
                <Typography variant="h5" sx={{ fontWeight: 800, color: 'primary.main' }}>
                  {formatCurrency(metrics.monthly_revenue)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">Monthly Net Profit</Typography>
                <Typography variant="h5" sx={{ fontWeight: 800, color: 'success.main' }}>
                  {formatCurrency(metrics.monthly_profit)}
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="body2" color="text.secondary">Profit Rate</Typography>
                <Typography variant="h5" sx={{ fontWeight: 800, color: profitabilityRate > 0 ? 'success.main' : 'error.main' }}>
                  {profitabilityRate}%
                </Typography>
              </Box>
            </Box>

            {/* Custom SVG / HTML Visual representation of billing volume ratios */}
            <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 120 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 700 }}>Monthly Breakdown</Typography>
              <Stack spacing={2}>
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>Revenue Allocation (100%)</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>{formatCurrency(metrics.monthly_revenue)}</Typography>
                  </Box>
                  <Box sx={{ width: '100%', height: 12, bgcolor: 'action.hover', borderRadius: '6px', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '100%' }}
                      transition={{ duration: 0.8 }}
                      style={{ height: '100%', background: 'linear-gradient(90deg, #3B82F6 0%, #1D4ED8 100%)' }}
                    />
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>Net Profit margin ({profitabilityRate}%)</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.main' }}>{formatCurrency(metrics.monthly_profit)}</Typography>
                  </Box>
                  <Box sx={{ width: '100%', height: 12, bgcolor: 'action.hover', borderRadius: '6px', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(0, Math.min(100, profitabilityRate))}%` }}
                      transition={{ duration: 0.8, delay: 0.2 }}
                      style={{ height: '100%', background: 'linear-gradient(90deg, #10B981 0%, #059669 100%)' }}
                    />
                  </Box>
                </Box>
              </Stack>
            </Box>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Enterprise stock inventory & customer summaries */}
      <Grid container spacing={3}>
        {/* Inventory Summary */}
        <Grid size={{ xs: 12, md: 6 }}>
          <PremiumCard sx={{ p: 3, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>Inventory Status</Typography>
              <Typography variant="body2" sx={{ fontWeight: 750, color: 'primary.main' }}>
                Value: {formatCurrency(metrics.current_stock_value)}
              </Typography>
            </Box>
            <Divider sx={{ mb: 2 }} />

            <Stack spacing={2.5}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Total Products</Typography>
                  <Typography variant="caption" color="text.secondary">Active catalogue list</Typography>
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 750 }}>{metrics.total_products}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: metrics.low_stock_products_count > 0 ? 'warning.main' : 'text.primary' }}>
                    Low Stock Alert
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Items below re-order thresholds</Typography>
                </Box>
                <Chip
                  label={metrics.low_stock_products_count}
                  color={metrics.low_stock_products_count > 0 ? 'warning' : 'default'}
                  sx={{ fontWeight: 700 }}
                />
              </Box>
            </Stack>

            {metrics.low_stock_products_count > 0 && (
              <Box sx={{ mt: 3, p: 2, bgcolor: 'warning.light', color: 'warning.dark', borderRadius: '12px', display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>Replenishment needed</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    You have {metrics.low_stock_products_count} items running low. Issue a Purchase Order to replenish stocks.
                  </Typography>
                </Box>
              </Box>
            )}
          </PremiumCard>
        </Grid>

        {/* Directory & Invoices counts */}
        <Grid size={{ xs: 12, md: 6 }}>
          <PremiumCard sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Enterprise Directory Summary</Typography>
            <Divider sx={{ mb: 2 }} />

            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <PremiumCard sx={{ p: 2, textAlign: 'center', bgcolor: 'action.hover', border: 'none' }}>
                  <Users size={20} style={{ margin: '0 auto 8px', color: '#3B82F6' }} />
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{metrics.total_customers}</Typography>
                  <Typography variant="caption" color="text.secondary">Customers</Typography>
                </PremiumCard>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <PremiumCard sx={{ p: 2, textAlign: 'center', bgcolor: 'action.hover', border: 'none' }}>
                  <Building size={20} style={{ margin: '0 auto 8px', color: '#10B981' }} />
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{metrics.total_vendors}</Typography>
                  <Typography variant="caption" color="text.secondary">Vendors</Typography>
                </PremiumCard>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <PremiumCard sx={{ p: 2, textAlign: 'center', bgcolor: 'action.hover', border: 'none' }}>
                  <FileText size={20} style={{ margin: '0 auto 8px', color: '#7C3AED' }} />
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{metrics.total_invoices}</Typography>
                  <Typography variant="caption" color="text.secondary">Sales Invoices</Typography>
                </PremiumCard>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <PremiumCard sx={{ p: 2, textAlign: 'center', bgcolor: 'action.hover', border: 'none' }}>
                  <IndianRupee size={20} style={{ margin: '0 auto 8px', color: '#EF4444' }} />
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{formatCurrency(metrics.pending_payments)}</Typography>
                  <Typography variant="caption" color="text.secondary">Pending Receivables</Typography>
                </PremiumCard>
              </Grid>
            </Grid>
          </PremiumCard>
        </Grid>
      </Grid>
    </Box>
  );
};
