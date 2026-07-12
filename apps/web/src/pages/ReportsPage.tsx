import React, { useState } from 'react';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  TextField,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Divider,
  Stack,
  LinearProgress,
  MenuItem,
  Chip,
} from '@mui/material';
import {
  Download,
  Calendar,
  FileText,
  TrendingUp,
  Percent,
  Layers,
  ArrowUpRight,
  Package,
  RotateCw,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useSalesReport,
  usePurchaseReport,
  useInventoryReport,
  useGstReport,
  useProfitLossReport,
  useQuotationReport,
} from '../hooks/useReports';
import { PremiumCard } from '../components/Display';
import { reportApi } from '../api/report.api';

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export const ReportsPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();

  // Selected tab
  const [activeTab, setActiveTab] = useState(0);

  // General filters
  const [fromDate, setFromDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));

  // GST Period filters
  const [gstPeriod, setGstPeriod] = useState<'monthly' | 'quarterly' | 'yearly'>('yearly');
  const [gstYear, setGstYear] = useState<number>(new Date().getFullYear());
  const [gstMonthOrQuarter, setGstMonthOrQuarter] = useState<number>(1);

  // Hook reports queries
  const { data: sales, isLoading: salesLoading } = useSalesReport({
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
  });

  const { data: purchases, isLoading: purchasesLoading } = usePurchaseReport({
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
  });

  const { data: inventory, isLoading: inventoryLoading } = useInventoryReport();

  const { data: gst, isLoading: gstLoading } = useGstReport({
    period: gstPeriod,
    year: gstYear,
    month_or_quarter: gstMonthOrQuarter || undefined,
  });

  const { data: profitLoss, isLoading: plLoading } = useProfitLossReport({
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
  });

  const { data: quotationReport, isLoading: quotationLoading } = useQuotationReport({
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
  });

  const handleExport = async (reportType: string) => {
    try {
      showSuccess(`Generating ${reportType.toUpperCase()} export...`);
      const blob = await reportApi.exportReport({
        report_type: reportType,
        format: 'csv',
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${reportType}_report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showSuccess(`${reportType.toUpperCase()} report exported successfully.`);
    } catch (err: any) {
      showError('Failed to export CSV file.');
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Reports Center
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Inspect business ledger statements, file Indian GST summaries, and export transactional logs to CSV.
          </Typography>
        </Box>
      </Box>

      {/* Navigation Tabs */}
      <PremiumCard sx={{ bgcolor: 'background.paper' }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          indicatorColor="primary"
          textColor="primary"
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
        >
          <Tab label="Sales Ledger" icon={<FileText size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
          <Tab label="Purchase Ledger" icon={<Layers size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
          <Tab label="Inventory Valuation" icon={<Package size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
          <Tab label="Indian GST (GSTR)" icon={<Percent size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
          <Tab label="Profit & Loss" icon={<TrendingUp size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
          <Tab label="Quotation Conversion" icon={<RotateCw size={16} />} iconPosition="start" sx={{ fontWeight: 700, py: 2 }} />
        </Tabs>
      </PremiumCard>

      {/* Date Range Filter Panel (Hide on Inventory and GST tabs) */}
      {activeTab !== 2 && activeTab !== 3 && (
        <PremiumCard sx={{ p: 2 }}>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, md: 5 }}>
              <TextField
                fullWidth
                size="small"
                label="From Date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <TextField
                fullWidth
                size="small"
                label="To Date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
          </Grid>
        </PremiumCard>
      )}

      {/* Tab Contents */}
      <Box sx={{ width: '100%' }}>
        {/* 1. SALES REPORT */}
        {activeTab === 0 && (
          <Stack spacing={3}>
            {salesLoading && <LinearProgress />}
            {sales && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Invoices Count</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1 }}>{sales.invoice_count}</Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Total Sales (Gross)</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'primary.main' }}>
                        {formatCurrency(sales.total_sales)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>GST Collected</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'info.main' }}>
                        {formatCurrency(sales.gst_collected)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Net Revenue</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'success.main' }}>
                        {formatCurrency(sales.net_revenue)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Sales Summary Details</Typography>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={() => handleExport('sales')}>
                      Export CSV
                    </Button>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table>
                      <TableBody>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Gross Total Sales</TableCell>
                          <TableCell align="right">{formatCurrency(sales.total_sales)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Total Discounts Deducted</TableCell>
                          <TableCell align="right" sx={{ color: 'error.main' }}>−{formatCurrency(sales.discount)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Total Input tax (GST Collected)</TableCell>
                          <TableCell align="right" sx={{ color: 'info.main' }}>{formatCurrency(sales.gst_collected)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 800 }}>Net Revenue (Sales - Discounts + GST)</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800, color: 'success.main' }}>
                            {formatCurrency(sales.net_revenue)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}

        {/* 2. PURCHASE REPORT */}
        {activeTab === 1 && (
          <Stack spacing={3}>
            {purchasesLoading && <LinearProgress />}
            {purchases && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Purchase Count</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1 }}>{purchases.purchase_count}</Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Total Purchases Value</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'error.main' }}>
                        {formatCurrency(purchases.total_purchase_value)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>GST Paid on Purchases</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'info.main' }}>
                        {formatCurrency(purchases.gst_paid)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Vendor-wise Purchase Split</Typography>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={() => handleExport('purchases')}>
                      Export CSV
                    </Button>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', mb: 4 }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Vendor Name</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Orders Count</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Total Value</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {purchases.vendor_wise_summary.map((v) => (
                          <TableRow key={v.vendor_id}>
                            <TableCell>{v.vendor_name}</TableCell>
                            <TableCell align="right">{v.purchase_count}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(v.total_amount)}</TableCell>
                          </TableRow>
                        ))}
                        {purchases.vendor_wise_summary.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} align="center">No vendor logs found for this date range.</TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>Monthly Orders Trend</Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Month</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Orders Count</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">GST Paid</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Total Purchases</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {purchases.monthly_summary.map((m) => (
                          <TableRow key={m.month}>
                            <TableCell sx={{ fontWeight: 600 }}>{m.month}</TableCell>
                            <TableCell align="right">{m.purchase_count}</TableCell>
                            <TableCell align="right">{formatCurrency(m.gst_paid)}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrency(m.total_amount)}</TableCell>
                          </TableRow>
                        ))}
                        {purchases.monthly_summary.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={4} align="center">No monthly stats logged.</TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}

        {/* 3. INVENTORY VALUATION */}
        {activeTab === 2 && (
          <Stack spacing={3}>
            {inventoryLoading && <LinearProgress />}
            {inventory && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Low Stock Warns</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'warning.main' }}>
                        {inventory.low_stock_products.length}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Out of Stock Products</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'error.main' }}>
                        {inventory.out_of_stock_products.length}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Asset Valuation</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'success.main' }}>
                        {formatCurrency(inventory.inventory_value.reduce((sum, item) => sum + Number(item.total_value), 0))}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Inventory Assets Ledger</Typography>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={() => handleExport('inventory')}>
                      Export CSV
                    </Button>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', mb: 4 }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Product Name</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>SKU</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Current Stock</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Cost Price</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Valuation</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {inventory.inventory_value.map((item) => (
                          <TableRow key={item.product_id}>
                            <TableCell sx={{ fontWeight: 650 }}>{item.product_name}</TableCell>
                            <TableCell>{item.sku}</TableCell>
                            <TableCell align="right">{item.current_stock}</TableCell>
                            <TableCell align="right">{formatCurrency(item.cost_price)}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>{formatCurrency(item.total_value)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>Recent Stock Movements</Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Timestamp</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Product</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Movement Type</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Reference Type</TableCell>
                          <TableCell sx={{ fontWeight: 700 }} align="right">Quantity Change</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {inventory.stock_movements.map((move) => (
                          <TableRow key={move.id}>
                            <TableCell>{formatDate(move.created_at)}</TableCell>
                            <TableCell>{move.product_name}</TableCell>
                            <TableCell><Chip label={move.transaction_type} size="small" color={move.quantity_change > 0 ? 'success' : 'error'} variant="outlined" /></TableCell>
                            <TableCell>{move.reference_type}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700, color: move.quantity_change > 0 ? 'success.main' : 'error.main' }}>
                              {move.quantity_change > 0 ? `+${move.quantity_change}` : move.quantity_change}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}

        {/* 4. INDIAN GST */}
        {activeTab === 3 && (
          <Stack spacing={3}>
            {/* GST filters */}
            <PremiumCard sx={{ p: 2 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Period"
                    value={gstPeriod}
                    onChange={(e) => setGstPeriod(e.target.value as any)}
                  >
                    <MenuItem value="monthly">Monthly</MenuItem>
                    <MenuItem value="quarterly">Quarterly</MenuItem>
                    <MenuItem value="yearly">Yearly</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Year"
                    type="number"
                    value={gstYear}
                    onChange={(e) => setGstYear(parseInt(e.target.value, 10) || new Date().getFullYear())}
                  />
                </Grid>
                {gstPeriod !== 'yearly' && (
                  <Grid size={{ xs: 12, md: 4 }}>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label={gstPeriod === 'monthly' ? 'Month' : 'Quarter'}
                      value={gstMonthOrQuarter}
                      onChange={(e) => setGstMonthOrQuarter(parseInt(e.target.value, 10) || 1)}
                    >
                      {gstPeriod === 'monthly' ? (
                        Array.from({ length: 12 }, (_, i) => (
                          <MenuItem key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('en', { month: 'long' })}</MenuItem>
                        ))
                      ) : (
                        [1, 2, 3, 4].map((q) => (
                          <MenuItem key={q} value={q}>Q{q}</MenuItem>
                        ))
                      )}
                    </TextField>
                  </Grid>
                )}
              </Grid>
            </PremiumCard>

            {gstLoading && <LinearProgress />}
            {gst && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>CGST+SGST Splits</Typography>
                      <Typography variant="h5" sx={{ fontWeight: 800, mt: 1 }}>
                        {formatCurrency(gst.cgst_collected + gst.sgst_collected)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">CGST: {formatCurrency(gst.cgst_collected)} | SGST: {formatCurrency(gst.sgst_collected)}</Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>IGST Collected</Typography>
                      <Typography variant="h5" sx={{ fontWeight: 800, mt: 1 }}>
                        {formatCurrency(gst.igst_collected)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">Inter-state sales tax</Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Net Liability</Typography>
                      <Typography variant="h5" sx={{ fontWeight: 800, mt: 1, color: gst.net_gst_liability >= 0 ? 'error.main' : 'success.main' }}>
                        {formatCurrency(gst.net_gst_liability)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">GST Collected − GST Paid (ITC)</Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Input Tax Credit (ITC) Details</Typography>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={() => handleExport('gst')}>
                      Export CSV
                    </Button>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table>
                      <TableBody>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>CGST Collected (Sales)</TableCell>
                          <TableCell align="right">{formatCurrency(gst.cgst_collected)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>SGST Collected (Sales)</TableCell>
                          <TableCell align="right">{formatCurrency(gst.sgst_collected)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>IGST Collected (Sales)</TableCell>
                          <TableCell align="right">{formatCurrency(gst.igst_collected)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 750 }}>Total Tax Liability on Output Sales</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 750, color: 'primary.main' }}>
                            {formatCurrency(gst.cgst_collected + gst.sgst_collected + gst.igst_collected)}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Input tax credit (ITC) paid on purchases/expenses</TableCell>
                          <TableCell align="right" sx={{ color: 'success.main' }}>−{formatCurrency(gst.gst_paid)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 800 }}>Net GST Liability (Payable to government)</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800, color: gst.net_gst_liability >= 0 ? 'error.main' : 'success.main' }}>
                            {formatCurrency(gst.net_gst_liability)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}

        {/* 5. PROFIT & LOSS */}
        {activeTab === 4 && (
          <Stack spacing={3}>
            {plLoading && <LinearProgress />}
            {profitLoss && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Gross revenue (Sales)</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'primary.main' }}>
                        {formatCurrency(profitLoss.revenue)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Cost of Purchases (COGS)</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'error.main' }}>
                        {formatCurrency(profitLoss.purchase_cost)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Net profit</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: profitLoss.net_profit >= 0 ? 'success.main' : 'error.main' }}>
                        {formatCurrency(profitLoss.net_profit)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>Profit & Loss Ledger Statement</Typography>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={() => handleExport('profit-loss')}>
                      Export CSV
                    </Button>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table>
                      <TableBody>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 750 }}>Gross sales revenue</TableCell>
                          <TableCell align="right" sx={{ color: 'success.main' }}>{formatCurrency(profitLoss.revenue)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, pl: 4 }}>Less: Cost of goods purchased</TableCell>
                          <TableCell align="right" sx={{ color: 'error.main' }}>−{formatCurrency(profitLoss.purchase_cost)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 750 }}>Gross profit margin</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 750 }}>{formatCurrency(profitLoss.gross_profit)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, pl: 4 }}>Less: Operating overhead expenses</TableCell>
                          <TableCell align="right" sx={{ color: 'error.main' }}>−{formatCurrency(profitLoss.expenses)}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 800 }}>Net operating profit (Net profit before taxes)</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 850, color: profitLoss.net_profit >= 0 ? 'success.main' : 'error.main' }}>
                            {formatCurrency(profitLoss.net_profit)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}

        {/* 6. QUOTATION CONVERSION REPORT */}
        {activeTab === 5 && (
          <Stack spacing={3}>
            {quotationLoading && <LinearProgress />}
            {quotationReport && (
              <>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Total Quotations</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1 }}>{quotationReport.total_quotations}</Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Converted Quotations</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'success.main' }}>
                        {quotationReport.converted_quotations}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Conversion Rate</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'secondary.main' }}>
                        {quotationReport.total_quotations > 0 ? Math.round((quotationReport.converted_quotations / quotationReport.total_quotations) * 100) : 0}%
                      </Typography>
                    </PremiumCard>
                  </Grid>
                  <Grid size={{ xs: 12, md: 3 }}>
                    <PremiumCard sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>Converted Revenue</Typography>
                      <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, color: 'primary.main' }}>
                        {formatCurrency(quotationReport.converted_value)}
                      </Typography>
                    </PremiumCard>
                  </Grid>
                </Grid>

                <PremiumCard sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Conversion by Customers</Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Customer Name</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>Quotations Sent</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>Total Value</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {quotationReport.customer_wise_summary.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                              No conversion data found for the selected date range.
                            </TableCell>
                          </TableRow>
                        ) : (
                          quotationReport.customer_wise_summary.map((item) => (
                            <TableRow key={item.customer_id}>
                              <TableCell>{item.customer_name}</TableCell>
                              <TableCell align="right">{item.quotation_count}</TableCell>
                              <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(item.total_amount)}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>

                <PremiumCard sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>Conversion Trends (Monthly)</Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: 'action.hover' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Month</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>Quotations Created</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>Total Volume</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {quotationReport.monthly_summary.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                              No monthly trends data found.
                            </TableCell>
                          </TableRow>
                        ) : (
                          quotationReport.monthly_summary.map((item) => (
                            <TableRow key={item.month}>
                              <TableCell>{item.month}</TableCell>
                              <TableCell align="right">{item.quotation_count}</TableCell>
                              <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(item.total_amount)}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </PremiumCard>
              </>
            )}
          </Stack>
        )}
      </Box>
    </Box>
  );
};
