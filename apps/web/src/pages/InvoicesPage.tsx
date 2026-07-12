import React, { useState, useDeferredValue, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
  TextField,
  MenuItem,
  InputAdornment,
  Grid,
  Chip,
  Dialog as MuiDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  TablePagination,
  Button,
  Divider,
  Stack,
  Select,
  FormControl,
  InputLabel,
  Avatar,
} from '@mui/material';
import {
  Plus,
  Search,
  RotateCw,
  Eye,
  Trash2,
  FileText,
  IndianRupee,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useInvoices,
  useCreateInvoice,
  useUpdateInvoice,
  useDeleteInvoice,
} from '../hooks/useInvoices';
import { useCustomers } from '../hooks/useCustomers';
import { useProducts } from '../hooks/useProducts';
import { useCreatePayment } from '../hooks/usePayments';
import { PremiumCard, EmptyState } from '../components/Display';
import { PrimaryButton } from '../components/Button';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import type { Invoice, InvoiceStatus, InvoiceCreateInput } from '../types/invoice';
import type { PaymentMethod } from '../types/payment';

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' }> = {
  DRAFT: { label: 'Draft', color: 'default' },
  FINALIZED: { label: 'Finalized', color: 'info' },
  PAID: { label: 'Paid', color: 'success' },
  PARTIALLY_PAID: { label: 'Partially Paid', color: 'warning' },
  OVERDUE: { label: 'Overdue', color: 'error' },
};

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

export const InvoicesPage: React.FC = () => {
  const { company } = useAuth();
  const { showSuccess, showError } = useFeedbackSnackbar();
  const navigate = useNavigate();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);

  // Fetch data
  const { data: customerData } = useCustomers({ page: 1, page_size: 200 });
  const customers = customerData?.items ?? [];

  const { data, isLoading, isFetching, refetch } = useInvoices({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch || undefined,
    customer_id: customerFilter || undefined,
  });

  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice();
  const deleteInvoice = useDeleteInvoice();
  const recordPayment = useCreatePayment();

  const invoices = data?.items ?? [];
  const total = data?.total ?? 0;

  // Real-time calculations
  const summaryStats = useMemo(() => {
    return {
      totalCount: total,
      totalValue: data?.summary?.total_value ?? 0,
      totalPaid: data?.summary?.total_paid ?? 0,
      totalDue: data?.summary?.total_due ?? 0,
    };
  }, [data, total]);

  // Handlers
  const handleView = (inv: Invoice) => {
    setViewInvoice(inv);
    setViewOpen(true);
  };

  const handleFinalize = async (inv: Invoice) => {
    try {
      await updateInvoice.mutateAsync({
        id: inv.id,
        data: { status: 'FINALIZED' },
      });
      showSuccess(`Invoice ${inv.invoice_number} finalized successfully. Stock levels updated!`);
      // Update details view if open
      if (viewInvoice && viewInvoice.id === inv.id) {
        setViewInvoice(prev => prev ? { ...prev, status: 'FINALIZED' } : null);
      }
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to finalize invoice.');
    }
  };

  const handleDeleteConfirm = (inv: Invoice) => {
    setInvoiceToDelete(inv);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!invoiceToDelete) return;
    try {
      await deleteInvoice.mutateAsync(invoiceToDelete.id);
      showSuccess('Draft invoice deleted successfully.');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to delete invoice.');
    } finally {
      setDeleteConfirmOpen(false);
      setInvoiceToDelete(null);
    }
  };

  const handleOpenPayment = (inv: Invoice) => {
    setPaymentInvoice(inv);
    setPaymentOpen(true);
  };

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setPageSize(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Invoices
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Manage invoices, finalize sales, track payment collections, and inspect GST splits.
          </Typography>
        </Box>
        <PrimaryButton startIcon={<Plus size={18} />} onClick={() => setCreateOpen(true)}>
          New Invoice
        </PrimaryButton>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.light', p: 1 }}><FileText size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Invoices
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {summaryStats.totalCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'info.light', color: 'info.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Revenue
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalValue)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><ShieldCheck size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Payments Received
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalPaid)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'error.light', color: 'error.dark', p: 1 }}><Clock size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Balance Due
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalDue)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Filters */}
      <PremiumCard sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, flexGrow: 1 }}>
            <TextField
              placeholder="Search by invoice number, reference..."
              size="small"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              sx={{ minWidth: 260 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={18} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              select
              label="Customer"
              size="small"
              value={customerFilter}
              onChange={(e) => { setCustomerFilter(e.target.value); setPage(0); }}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">All Customers</MenuItem>
              {customers.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.customer_name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Status"
              size="small"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="DRAFT">Draft</MenuItem>
              <MenuItem value="FINALIZED">Finalized</MenuItem>
              <MenuItem value="PAID">Paid</MenuItem>
              <MenuItem value="PARTIALLY_PAID">Partially Paid</MenuItem>
              <MenuItem value="OVERDUE">Overdue</MenuItem>
            </TextField>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Reload">
              <IconButton onClick={() => refetch()} disabled={isFetching}>
                <RotateCw size={18} className={isFetching ? 'animate-spin' : ''} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </PremiumCard>

      {/* Invoices List Table */}
      <PremiumCard>
        {isLoading && <LinearProgress />}
        {!isLoading && invoices.length === 0 ? (
          <EmptyState
            title="No invoices found"
            description="Generate invoices from ACCEPTED quotations or create directly. Click New Invoice to get started."
            actionText="New Invoice"
            onAction={() => setCreateOpen(true)}
            icon={<FileText size={48} />}
          />
        ) : (
          <>
            <TableContainer>
              <Table sx={{ minWidth: 800 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Invoice #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Customer</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Due Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Amount</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Paid</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Balance</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invoices
                    .filter((inv) => !statusFilter || inv.status === statusFilter)
                    .map((inv) => {
                      const customer = customers.find((c) => c.id === inv.customer_id);
                      return (
                        <TableRow key={inv.id} hover onClick={() => handleView(inv)} sx={{ cursor: 'pointer' }}>
                          <TableCell sx={{ fontWeight: 650 }}>{inv.invoice_number}</TableCell>
                          <TableCell>{customer?.customer_name || 'Loading...'}</TableCell>
                          <TableCell>{formatDate(inv.invoice_date)}</TableCell>
                          <TableCell>{inv.due_date ? formatDate(inv.due_date) : '—'}</TableCell>
                          <TableCell>
                            <Chip
                              label={STATUS_CONFIG[inv.status].label}
                              color={STATUS_CONFIG[inv.status].color}
                              size="small"
                              sx={{ fontWeight: 700 }}
                            />
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(inv.total_amount)}</TableCell>
                          <TableCell align="right" color="success.main">{formatCurrency(inv.amount_paid)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600, color: inv.balance_due > 0 ? 'error.main' : 'text.primary' }}>
                            {formatCurrency(inv.balance_due)}
                          </TableCell>
                          <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                            <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center' }}>
                              <Tooltip title="View Details">
                                <IconButton size="small" onClick={() => handleView(inv)}>
                                  <Eye size={16} />
                                </IconButton>
                              </Tooltip>
                              {inv.status === 'DRAFT' && (
                                <>
                                  <Tooltip title="Finalize (Stock deduction)">
                                    <IconButton size="small" color="primary" onClick={() => handleFinalize(inv)}>
                                      <CheckCircle size={16} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Delete">
                                    <IconButton size="small" color="error" onClick={() => handleDeleteConfirm(inv)}>
                                      <Trash2 size={16} />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              {inv.status !== 'DRAFT' && inv.balance_due > 0 && (
                                <Tooltip title="Record Payment">
                                  <IconButton size="small" color="success" onClick={() => handleOpenPayment(inv)}>
                                    <CreditCard size={16} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={handleChangePage}
              rowsPerPage={pageSize}
              onRowsPerPageChange={handleChangeRowsPerPage}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </>
        )}
      </PremiumCard>

      {/* Invoice Details Dialog */}
      <MuiDialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
        {viewInvoice && (
          <>
            <DialogTitle sx={{ fontWeight: 800, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>Invoice: {viewInvoice.invoice_number}</Box>
              <Chip
                label={STATUS_CONFIG[viewInvoice.status].label}
                color={STATUS_CONFIG[viewInvoice.status].color}
                size="small"
              />
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Customer</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {customers.find(c => c.id === viewInvoice.customer_id)?.customer_name || 'Loading...'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Invoice Date</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(viewInvoice.invoice_date)}</Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Due Date</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{viewInvoice.due_date ? formatDate(viewInvoice.due_date) : '—'}</Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Place of Supply</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{viewInvoice.place_of_supply || '—'}</Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Line Items</Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: 'action.hover' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>#</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Product ID</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Qty</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Unit Price</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">GST % (Snapshot)</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Tax Amount</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {viewInvoice.items.map((item, idx) => (
                      <TableRow key={item.id}>
                        <TableCell>{idx + 1}</TableCell>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{item.product_id}</TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="right">{formatCurrency(item.unit_price)}</TableCell>
                        <TableCell align="right">{item.gst_rate_snapshot}%</TableCell>
                        <TableCell align="right">{formatCurrency(item.tax_amount)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(item.line_total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              <Divider sx={{ my: 3 }} />

              {/* Invoice Totals */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Box sx={{ minWidth: 300 }}>
                  <Stack spacing={1.25}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                      <Typography variant="body2">{formatCurrency(viewInvoice.subtotal)}</Typography>
                    </Box>
                    {viewInvoice.discount > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Discount</Typography>
                        <Typography variant="body2" color="error.main">−{formatCurrency(viewInvoice.discount)}</Typography>
                      </Box>
                    )}
                    {viewInvoice.cgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">CGST (Intra-state split)</Typography>
                        <Typography variant="body2">{formatCurrency(viewInvoice.cgst)}</Typography>
                      </Box>
                    )}
                    {viewInvoice.sgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">SGST (Intra-state split)</Typography>
                        <Typography variant="body2">{formatCurrency(viewInvoice.sgst)}</Typography>
                      </Box>
                    )}
                    {viewInvoice.igst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">IGST (Inter-state)</Typography>
                        <Typography variant="body2">{formatCurrency(viewInvoice.igst)}</Typography>
                      </Box>
                    )}
                    <Divider />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Total Amount</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, color: 'primary.main' }}>
                        {formatCurrency(viewInvoice.total_amount)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="success.main">Amount Paid</Typography>
                      <Typography variant="body2" color="success.main" sx={{ fontWeight: 600 }}>{formatCurrency(viewInvoice.amount_paid)}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>Balance Due</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: viewInvoice.balance_due > 0 ? 'error.main' : 'text.primary' }}>
                        {formatCurrency(viewInvoice.balance_due)}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              </Box>

              {viewInvoice.notes && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Notes</Typography>
                  <Typography variant="body2">{viewInvoice.notes}</Typography>
                </Box>
              )}

              {viewInvoice.quotation_id && (
                <PremiumCard sx={{ p: 2, mt: 3, border: 1, borderColor: 'primary.light', bgcolor: 'primary.50' }}>
                  <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FileText size={16} /> Created From Quotation
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Quotation Number</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {viewInvoice.quotation_number || '—'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Quotation Date</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {viewInvoice.quotation_date ? formatDate(viewInvoice.quotation_date) : '—'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Sales Person</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {viewInvoice.sales_person || '—'}
                      </Typography>
                    </Grid>
                  </Grid>
                  <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-start' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      onClick={() => {
                        setViewOpen(false);
                        navigate(`/quotations?search=${viewInvoice.quotation_number || ''}`);
                      }}
                    >
                      Open Quotation
                    </Button>
                  </Box>
                </PremiumCard>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
              {viewInvoice.status === 'DRAFT' && (
                <PrimaryButton startIcon={<CheckCircle size={16} />} onClick={() => handleFinalize(viewInvoice)}>
                  Finalize Invoice
                </PrimaryButton>
              )}
              {viewInvoice.status !== 'DRAFT' && viewInvoice.balance_due > 0 && (
                <PrimaryButton startIcon={<CreditCard size={16} />} onClick={() => handleOpenPayment(viewInvoice)}>
                  Record Payment
                </PrimaryButton>
              )}
              <Button onClick={() => setViewOpen(false)}>Close</Button>
            </DialogActions>
          </>
        )}
      </MuiDialog>

      {/* Create Dialog */}
      <CreateInvoiceDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        companyId={company?.id || ''}
        customers={customers}
      />

      {/* Record Payment Dialog */}
      {paymentInvoice && (
        <RecordPaymentDialog
          open={paymentOpen}
          onClose={() => { setPaymentOpen(false); setPaymentInvoice(null); }}
          invoice={paymentInvoice}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Delete Invoice Draft"
        description={`Are you sure you want to delete invoice draft ${invoiceToDelete?.invoice_number}? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteConfirmOpen(false); setInvoiceToDelete(null); }}
        confirmText="Delete"
        cancelText="Cancel"
      />
    </Box>
  );
};

// ─── Create Invoice Dialog ───────────────────────────────────────────────
interface CreateInvoiceDialogProps {
  open: boolean;
  onClose: () => void;
  companyId: string;
  customers: any[];
}

const CreateInvoiceDialog: React.FC<CreateInvoiceDialogProps> = ({ open, onClose, companyId, customers }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const createInvoice = useCreateInvoice();
  const { data: productData } = useProducts({ page: 1, page_size: 500 });
  const products = productData?.items ?? [];

  // Form State
  const [customerId, setCustomerId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Array<{ product_id: string; quantity: number; unit_price: number }>>([
    { product_id: '', quantity: 1, unit_price: 0 },
  ]);

  const handleProductChange = (index: number, prodId: string) => {
    const product = products.find((p) => p.id === prodId);
    if (!product) return;
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        product_id: prodId,
        unit_price: product.selling_price ?? 0,
      };
      return copy;
    });
  };

  const handleItemChange = (index: number, field: 'quantity' | 'unit_price', value: number) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const addItem = () => setItems((prev) => [...prev, { product_id: '', quantity: 1, unit_price: 0 }]);
  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setCustomerId('');
    setInvoiceDate(new Date().toISOString().slice(0, 10));
    setDueDate('');
    setPlaceOfSupply('');
    setDiscount(0);
    setNotes('');
    setItems([{ product_id: '', quantity: 1, unit_price: 0 }]);
  };

  const handleSubmit = async () => {
    if (!customerId) {
      showError('Please select a customer.');
      return;
    }
    const validItems = items.filter((item) => item.product_id);
    if (validItems.length === 0) {
      showError('Please add at least one valid product.');
      return;
    }

    try {
      await createInvoice.mutateAsync({
        company_id: companyId,
        customer_id: customerId,
        invoice_date: invoiceDate,
        due_date: dueDate || null,
        discount: discount,
        place_of_supply: placeOfSupply || null,
        notes: notes || null,
        items: validItems,
      });
      showSuccess('Invoice draft created successfully!');
      resetForm();
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to create invoice.');
    }
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  return (
    <MuiDialog open={open} onClose={onClose} maxWidth="lg" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>Create Invoice Draft</DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="customer-select-label-inv" shrink>Customer *</InputLabel>
              <Select
                labelId="customer-select-label-inv"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                label="Customer *"
                displayEmpty
                notched
              >
                <MenuItem value="" disabled>Select Customer</MenuItem>
                {customers.map((c) => (
                  <MenuItem key={c.id} value={c.id}>{c.customer_name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Invoice Date"
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Place of Supply"
              value={placeOfSupply}
              onChange={(e) => setPlaceOfSupply(e.target.value)}
              placeholder="e.g. Maharashtra"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Discount Amount"
              type="number"
              value={discount}
              onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 3 }} />

        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Line Items</Typography>
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', mb: 2 }}>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, minWidth: 200 }}>Product</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Qty</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Unit Price</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Total</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Select
                      fullWidth
                      size="small"
                      value={item.product_id}
                      onChange={(e) => handleProductChange(idx, e.target.value)}
                      displayEmpty
                    >
                      <MenuItem value="" disabled>Select Product</MenuItem>
                      {products.map((p) => (
                        <MenuItem key={p.id} value={p.id}>{p.product_name}</MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell align="right" sx={{ width: 100 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', parseFloat(e.target.value) || 0)}
                      slotProps={{ htmlInput: { min: 1 } }}
                      sx={{ width: 100 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ width: 120 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={item.unit_price}
                      onChange={(e) => handleItemChange(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                      slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                      sx={{ width: 120 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatCurrency(item.quantity * item.unit_price)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" color="error" onClick={() => removeItem(idx)} disabled={items.length <= 1}>
                      <Trash2 size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Button size="small" startIcon={<Plus size={16} />} onClick={addItem}>Add Line Item</Button>

        <Divider sx={{ my: 3 }} />

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 8 }}>
            <TextField
              fullWidth
              multiline
              rows={2}
              size="small"
              label="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Payment options, banking info, etc."
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box sx={{ pt: 1, textAlign: 'right' }}>
              <Typography variant="body2" color="text.secondary">Estimated Subtotal</Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: 'primary.main' }}>{formatCurrency(subtotal)}</Typography>
              <Typography variant="caption" color="text.secondary">GST will be calculated by the backend server.</Typography>
            </Box>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton onClick={handleSubmit} loading={createInvoice.isPending}>Create Invoice Draft</PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};

// ─── Record Payment Dialog ───────────────────────────────────────────────
interface RecordPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  invoice: Invoice;
}

const RecordPaymentDialog: React.FC<RecordPaymentDialogProps> = ({ open, onClose, invoice }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const recordPayment = useCreatePayment();

  // Form State
  const [amount, setAmount] = useState(invoice.balance_due);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = async () => {
    if (amount <= 0) {
      showError('Please enter a valid payment amount.');
      return;
    }
    try {
      await recordPayment.mutateAsync({
        invoice_id: invoice.id,
        amount: amount,
        payment_date: paymentDate,
        method: method,
        reference_number: referenceNumber || null,
        notes: notes || null,
      });
      showSuccess(`Payment of ${formatCurrency(amount)} recorded against ${invoice.invoice_number}!`);
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to record payment.');
    }
  };

  return (
    <MuiDialog open={open} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>Record Customer Payment</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '12px' }}>
            <Typography variant="body2" color="text.secondary">Paying Invoice</Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{invoice.invoice_number}</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
              <Typography variant="body2">Total Amount: <b>{formatCurrency(invoice.total_amount)}</b></Typography>
              <Typography variant="body2">Balance Due: <b style={{ color: 'red' }}>{formatCurrency(invoice.balance_due)}</b></Typography>
            </Box>
          </Box>
          <TextField
            fullWidth
            size="small"
            label="Payment Amount *"
            type="number"
            value={amount}
            onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            size="small"
            label="Payment Date *"
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <FormControl fullWidth size="small">
            <InputLabel id="payment-method-select-label" shrink>Payment Method *</InputLabel>
            <Select
              labelId="payment-method-select-label"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              label="Payment Method *"
              notched
            >
              <MenuItem value="CASH">Cash</MenuItem>
              <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
              <MenuItem value="UPI">UPI</MenuItem>
              <MenuItem value="CHEQUE">Cheque</MenuItem>
              <MenuItem value="OTHER">Other</MenuItem>
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            label="Reference Number"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="e.g. Transaction ID, Check #"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            size="small"
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Internal notes"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton onClick={handleSubmit} loading={recordPayment.isPending}>Record Payment</PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};
