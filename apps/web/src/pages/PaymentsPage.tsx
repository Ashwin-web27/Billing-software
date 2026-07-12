import React, { useState, useDeferredValue, useMemo } from 'react';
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
  CreditCard,
  Building,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  usePayments,
  useCreatePayment,
  useDeletePayment,
} from '../hooks/usePayments';
import { useInvoices } from '../hooks/useInvoices';
import { useCustomers } from '../hooks/useCustomers';
import { PremiumCard, EmptyState } from '../components/Display';
import { PrimaryButton } from '../components/Button';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import type { Payment, PaymentMethod } from '../types/payment';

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

export const PaymentsPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();

  // Search & Filter state
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [invoiceFilter, setInvoiceFilter] = useState('');

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  // Fetch lists
  const { data: customerData } = useCustomers({ page: 1, page_size: 200 });
  const customers = customerData?.items ?? [];

  const { data: invoiceData } = useInvoices({ page: 1, page_size: 500 });
  const invoices = invoiceData?.items ?? [];

  const { data, isLoading, isFetching, refetch } = usePayments({
    page: page + 1,
    page_size: pageSize,
    invoice_id: invoiceFilter || undefined,
  });

  const createPayment = useCreatePayment();
  const deletePayment = useDeletePayment();

  const payments = data?.items ?? [];
  const total = data?.total ?? 0;

  // Aggregate Metrics
  const totalPaid = useMemo(() => {
    return payments.reduce((sum, p) => sum + Number(p.amount), 0);
  }, [payments]);

  // Handlers
  const handleDeleteConfirm = (p: Payment) => {
    setPaymentToDelete(p);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!paymentToDelete) return;
    try {
      await deletePayment.mutateAsync(paymentToDelete.id);
      showSuccess('Payment transaction reversed/deleted successfully.');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to delete payment.');
    } finally {
      setDeleteConfirmOpen(false);
      setPaymentToDelete(null);
    }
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
            Payments
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Inspect client payment history, record credit payments, and balance accounts.
          </Typography>
        </Box>
        <PrimaryButton startIcon={<Plus size={18} />} onClick={() => setCreateOpen(true)}>
          Record Payment
        </PrimaryButton>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 6 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.light', p: 1 }}><CreditCard size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Payment Transactions
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {total}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 6 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Payments Collected
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(totalPaid)}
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
              select
              label="Filter by Invoice"
              size="small"
              value={invoiceFilter}
              onChange={(e) => { setInvoiceFilter(e.target.value); setPage(0); }}
              sx={{ minWidth: 260 }}
            >
              <MenuItem value="">All Invoices</MenuItem>
              {invoices.map((inv) => (
                <MenuItem key={inv.id} value={inv.id}>{inv.invoice_number}</MenuItem>
              ))}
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

      {/* Payments List Table */}
      <PremiumCard>
        {isLoading && <LinearProgress />}
        {!isLoading && payments.length === 0 ? (
          <EmptyState
            title="No payments recorded"
            description="Collect customer balances and register payment splits. Click Record Payment to get started."
            actionText="Record Payment"
            onAction={() => setCreateOpen(true)}
            icon={<CreditCard size={48} />}
          />
        ) : (
          <>
            <TableContainer>
              <Table sx={{ minWidth: 800 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Payment Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Invoice #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Customer</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Method</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Reference Number</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Notes</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Amount Paid</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payments.map((p) => {
                    const invoice = invoices.find((i) => i.id === p.invoice_id);
                    const customer = invoice ? customers.find((c) => c.id === invoice.customer_id) : null;
                    return (
                      <TableRow key={p.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{formatDate(p.payment_date)}</TableCell>
                        <TableCell>{invoice?.invoice_number || 'Loading...'}</TableCell>
                        <TableCell>{customer?.customer_name || '—'}</TableCell>
                        <TableCell>
                          <Chip label={p.method} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                        </TableCell>
                        <TableCell>{p.reference_number || '—'}</TableCell>
                        <TableCell sx={{ fontSize: '0.85rem' }}>{p.notes || '—'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: 'success.main' }}>
                          {formatCurrency(p.amount)}
                        </TableCell>
                        <TableCell align="center">
                          <Tooltip title="Reverse/Delete Payment">
                            <IconButton size="small" color="error" onClick={() => handleDeleteConfirm(p)}>
                              <Trash2 size={16} />
                            </IconButton>
                          </Tooltip>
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

      {/* Record Payment Dialog */}
      <CreatePaymentDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customers={customers}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Reverse Payment Transaction"
        description={`Are you sure you want to delete this payment of ${paymentToDelete ? formatCurrency(paymentToDelete.amount) : ''}? The parent invoice balance will be updated automatically.`}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteConfirmOpen(false); setPaymentToDelete(null); }}
        confirmText="Reverse"
        cancelText="Cancel"
      />
    </Box>
  );
};

// ─── Create Payment Dialog ───────────────────────────────────────────────
interface CreatePaymentDialogProps {
  open: boolean;
  onClose: () => void;
  customers: any[];
}

const CreatePaymentDialog: React.FC<CreatePaymentDialogProps> = ({ open, onClose, customers }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const recordPayment = useCreatePayment();

  // Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch invoices for selected customer
  const { data: customerInvoicesData } = useInvoices({
    customer_id: selectedCustomerId || undefined,
    page_size: 100,
  });
  
  // Filter only finalized/unpaid/partially-paid invoices
  const customerInvoices = useMemo(() => {
    if (!selectedCustomerId || !customerInvoicesData?.items) return [];
    return customerInvoicesData.items.filter(
      (inv) => inv.status !== 'DRAFT' && inv.status !== 'PAID' && inv.balance_due > 0
    );
  }, [selectedCustomerId, customerInvoicesData]);

  // Handle invoice selection changes (auto-fill remaining balance due)
  const handleInvoiceChange = (invId: string) => {
    setSelectedInvoiceId(invId);
    const invoice = customerInvoices.find((i) => i.id === invId);
    if (invoice) {
      setAmount(invoice.balance_due);
    }
  };

  const resetForm = () => {
    setSelectedCustomerId('');
    setSelectedInvoiceId('');
    setAmount(0);
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setMethod('CASH');
    setReferenceNumber('');
    setNotes('');
  };

  const handleSubmit = async () => {
    if (!selectedInvoiceId) {
      showError('Please select an invoice.');
      return;
    }
    if (amount <= 0) {
      showError('Please enter a valid payment amount.');
      return;
    }

    try {
      await recordPayment.mutateAsync({
        invoice_id: selectedInvoiceId,
        amount: amount,
        payment_date: paymentDate,
        method: method,
        reference_number: referenceNumber || null,
        notes: notes || null,
      });
      showSuccess(`Payment of ${formatCurrency(amount)} registered successfully!`);
      resetForm();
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
          <FormControl fullWidth size="small">
            <InputLabel id="customer-select-payment" shrink>Customer *</InputLabel>
            <Select
              labelId="customer-select-payment"
              value={selectedCustomerId}
              onChange={(e) => { setSelectedCustomerId(e.target.value); setSelectedInvoiceId(''); setAmount(0); }}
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

          <FormControl fullWidth size="small" disabled={!selectedCustomerId}>
            <InputLabel id="invoice-select-payment" shrink>Invoice *</InputLabel>
            <Select
              labelId="invoice-select-payment"
              value={selectedInvoiceId}
              onChange={(e) => handleInvoiceChange(e.target.value)}
              label="Invoice *"
              displayEmpty
              notched
            >
              <MenuItem value="" disabled>
                {selectedCustomerId ? 'Select Outstanding Invoice' : 'Select Customer First'}
              </MenuItem>
              {customerInvoices.map((inv) => (
                <MenuItem key={inv.id} value={inv.id}>
                  {inv.invoice_number} (Due: {formatCurrency(inv.balance_due)})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            size="small"
            label="Payment Amount *"
            type="number"
            value={amount}
            onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
            slotProps={{ inputLabel: { shrink: true } }}
            disabled={!selectedInvoiceId}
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
            <InputLabel id="payment-method-select-po" shrink>Payment Method *</InputLabel>
            <Select
              labelId="payment-method-select-po"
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
            placeholder="e.g. UPI Ref, NEFT ID, Check number"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            size="small"
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Transaction remarks"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton onClick={handleSubmit} loading={recordPayment.isPending} disabled={!selectedInvoiceId}>
          Record Payment
        </PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};
