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
  FileSpreadsheet,
  AlertCircle,
  Upload,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from '../hooks/useExpenses';
import { useVendors } from '../hooks/useVendors';
import { PremiumCard, EmptyState } from '../components/Display';
import { PrimaryButton } from '../components/Button';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import type { Expense, ExpenseCategory, ExpenseStatus } from '../types/expense';
import { apiClient } from '../api/client';

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  RENT: 'Rent',
  UTILITIES: 'Utilities',
  SALARIES: 'Salaries',
  OFFICE_SUPPLIES: 'Office Supplies',
  TRAVEL: 'Travel',
  MAINTENANCE: 'Maintenance',
  PROFESSIONAL_FEES: 'Professional Fees',
  MARKETING: 'Marketing',
  INSURANCE: 'Insurance',
  MISCELLANEOUS: 'Miscellaneous',
};

const STATUS_CONFIG: Record<ExpenseStatus, { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' }> = {
  DRAFT: { label: 'Draft', color: 'default' },
  SUBMITTED: { label: 'Submitted', color: 'info' },
  APPROVED: { label: 'Approved', color: 'primary' },
  REJECTED: { label: 'Rejected', color: 'error' },
  PAID: { label: 'Paid', color: 'success' },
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

export const ExpensesPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const { company } = useAuth();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | ''>('');
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | ''>('');
  const [vendorFilter, setVendorFilter] = useState('');

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewExpense, setViewExpense] = useState<Expense | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  // Fetch lists
  const { data: vendorData } = useVendors({ page: 1, page_size: 200 });
  const vendors = vendorData?.items ?? [];

  const { data, isLoading, isFetching, refetch } = useExpenses({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch || undefined,
    category: categoryFilter || undefined,
    status: statusFilter || undefined,
    vendor_id: vendorFilter || undefined,
  });

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  const expenses = data?.items ?? [];
  const total = data?.total ?? 0;

  // Aggregate Metrics
  const summaryStats = useMemo(() => {
    const totalVal = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const taxVal = expenses.reduce((sum, e) => sum + Number(e.gst_amount), 0);
    return {
      totalCount: total,
      totalValue: totalVal,
      totalTax: taxVal,
    };
  }, [expenses, total]);

  // Handlers
  const handleView = (exp: Expense) => {
    setViewExpense(exp);
    setViewOpen(true);
  };

  const handleUpdateStatus = async (exp: Expense, newStatus: ExpenseStatus) => {
    try {
      await updateExpense.mutateAsync({
        id: exp.id,
        data: { status: newStatus },
      });
      showSuccess(`Expense transaction status updated to ${newStatus.toLowerCase()}.`);
      // Update details view if open
      if (viewExpense && viewExpense.id === exp.id) {
        setViewExpense(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to update expense status.');
    }
  };

  const handleDeleteConfirm = (exp: Expense) => {
    setExpenseToDelete(exp);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!expenseToDelete) return;
    try {
      await deleteExpense.mutateAsync(expenseToDelete.id);
      showSuccess('Expense record deleted successfully.');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to delete expense.');
    } finally {
      setDeleteConfirmOpen(false);
      setExpenseToDelete(null);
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
            Expenses
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Record operational overheads, claim input tax credits, and log invoice attachments.
          </Typography>
        </Box>
        <PrimaryButton startIcon={<Plus size={18} />} onClick={() => setCreateOpen(true)}>
          Record Expense
        </PrimaryButton>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.light', p: 1 }}><FileSpreadsheet size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Transactions
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {summaryStats.totalCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'info.light', color: 'info.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Expense Value
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalValue)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Input GST Paid
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalTax)}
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
              placeholder="Search description, reference..."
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
              label="Category"
              size="small"
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value as ExpenseCategory | ''); setPage(0); }}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="">All Categories</MenuItem>
              {Object.entries(CATEGORY_LABELS).map(([key, value]) => (
                <MenuItem key={key} value={key}>{value}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Status"
              size="small"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as ExpenseStatus | ''); setPage(0); }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="DRAFT">Draft</MenuItem>
              <MenuItem value="SUBMITTED">Submitted</MenuItem>
              <MenuItem value="APPROVED">Approved</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
              <MenuItem value="PAID">Paid</MenuItem>
            </TextField>
            <TextField
              select
              label="Vendor"
              size="small"
              value={vendorFilter}
              onChange={(e) => { setVendorFilter(e.target.value); setPage(0); }}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">All Vendors</MenuItem>
              {vendors.map((v) => (
                <MenuItem key={v.id} value={v.id}>{v.vendor_name}</MenuItem>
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

      {/* Expenses List Table */}
      <PremiumCard>
        {isLoading && <LinearProgress />}
        {!isLoading && expenses.length === 0 ? (
          <EmptyState
            title="No expenses found"
            description="Log office rent, utilities, hardware, and marketing overheads. Click Record Expense to get started."
            actionText="Record Expense"
            onAction={() => setCreateOpen(true)}
            icon={<FileSpreadsheet size={48} />}
          />
        ) : (
          <>
            <TableContainer>
              <Table sx={{ minWidth: 800 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Vendor</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">GST Paid</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Amount</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {expenses.map((exp) => {
                    const vendor = vendors.find((v) => v.id === exp.vendor_id);
                    return (
                      <TableRow key={exp.id} hover onClick={() => handleView(exp)} sx={{ cursor: 'pointer' }}>
                        <TableCell sx={{ fontWeight: 600 }}>{formatDate(exp.expense_date)}</TableCell>
                        <TableCell>{CATEGORY_LABELS[exp.category]}</TableCell>
                        <TableCell sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {exp.description}
                        </TableCell>
                        <TableCell>{vendor?.vendor_name || '—'}</TableCell>
                        <TableCell>
                          <Chip
                            label={STATUS_CONFIG[exp.status].label}
                            color={STATUS_CONFIG[exp.status].color}
                            size="small"
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell align="right">{formatCurrency(exp.gst_amount)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 750, color: 'error.main' }}>
                          {formatCurrency(exp.amount)}
                        </TableCell>
                        <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                          <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center' }}>
                            <Tooltip title="View Details">
                              <IconButton size="small" onClick={() => handleView(exp)}>
                                <Eye size={16} />
                              </IconButton>
                            </Tooltip>
                            {exp.status === 'DRAFT' && (
                              <>
                                <Tooltip title="Submit for Approval">
                                  <IconButton size="small" color="info" onClick={() => handleUpdateStatus(exp, 'SUBMITTED')}>
                                    <CheckCircle size={16} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Delete">
                                  <IconButton size="small" color="error" onClick={() => handleDeleteConfirm(exp)}>
                                    <Trash2 size={16} />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {exp.status === 'SUBMITTED' && (
                              <>
                                <Tooltip title="Approve">
                                  <IconButton size="small" color="success" onClick={() => handleUpdateStatus(exp, 'APPROVED')}>
                                    <CheckCircle size={16} />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {exp.status === 'APPROVED' && (
                              <Tooltip title="Mark Paid">
                                <IconButton size="small" color="success" onClick={() => handleUpdateStatus(exp, 'PAID')}>
                                  <CheckCircle size={16} />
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

      {/* Expense Details Dialog */}
      <MuiDialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
        {viewExpense && (
          <>
            <DialogTitle sx={{ fontWeight: 800, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>Expense Details</Box>
              <Chip
                label={STATUS_CONFIG[viewExpense.status].label}
                color={STATUS_CONFIG[viewExpense.status].color}
                size="small"
              />
            </DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 1 }}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6 }}>
                    <Typography variant="caption" color="text.secondary">Category</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{CATEGORY_LABELS[viewExpense.category]}</Typography>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <Typography variant="caption" color="text.secondary">Expense Date</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(viewExpense.expense_date)}</Typography>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <Typography variant="caption" color="text.secondary">Vendor</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {vendors.find(v => v.id === viewExpense.vendor_id)?.vendor_name || '—'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <Typography variant="caption" color="text.secondary">Reference Number</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{viewExpense.reference_number || '—'}</Typography>
                  </Grid>
                </Grid>

                <Divider />

                <Box>
                  <Typography variant="caption" color="text.secondary">Description</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{viewExpense.description}</Typography>
                </Box>

                <Divider />

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">GST Amount</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(viewExpense.gst_amount)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>Total Amount</Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: 'error.main' }}>{formatCurrency(viewExpense.amount)}</Typography>
                </Box>

                {viewExpense.receipt_url && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Receipt Attachment</Typography>
                    <Button
                      variant="outlined"
                      size="small"
                      href={`/api/v1/uploads/expense_receipts/${viewExpense.receipt_url.split('/').pop()}`}
                      target="_blank"
                      startIcon={<FileText size={16} />}
                    >
                      View Attached Receipt
                    </Button>
                  </Box>
                )}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
              {viewExpense.status === 'DRAFT' && (
                <PrimaryButton startIcon={<CheckCircle size={16} />} onClick={() => handleUpdateStatus(viewExpense, 'SUBMITTED')}>
                  Submit for Approval
                </PrimaryButton>
              )}
              {viewExpense.status === 'SUBMITTED' && (
                <PrimaryButton startIcon={<CheckCircle size={16} />} onClick={() => handleUpdateStatus(viewExpense, 'APPROVED')}>
                  Approve Expense
                </PrimaryButton>
              )}
              {viewExpense.status === 'APPROVED' && (
                <PrimaryButton startIcon={<CheckCircle size={16} />} onClick={() => handleUpdateStatus(viewExpense, 'PAID')}>
                  Mark Paid
                </PrimaryButton>
              )}
              <Button onClick={() => setViewOpen(false)}>Close</Button>
            </DialogActions>
          </>
        )}
      </MuiDialog>

      {/* Record Expense Dialog */}
      <CreateExpenseDialog open={createOpen} onClose={() => setCreateOpen(false)} companyId={company?.id || ''} vendors={vendors} />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Delete Expense Transaction"
        description={`Are you sure you want to delete this expense record for ${expenseToDelete ? formatCurrency(expenseToDelete.amount) : ''}?`}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteConfirmOpen(false); setExpenseToDelete(null); }}
        confirmText="Delete"
        cancelText="Cancel"
      />
    </Box>
  );
};

// ─── Create Expense Dialog ───────────────────────────────────────────────
interface CreateExpenseDialogProps {
  open: boolean;
  onClose: () => void;
  companyId: string;
  vendors: any[];
}

const CreateExpenseDialog: React.FC<CreateExpenseDialogProps> = ({ open, onClose, companyId, vendors }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const createExpense = useCreateExpense();

  // Form State
  const [category, setCategory] = useState<ExpenseCategory>('OFFICE_SUPPLIES');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [gstAmount, setGstAmount] = useState(0);
  const [vendorId, setVendorId] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNumber, setReferenceNumber] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setIsUploading(true);

    try {
      const response = await apiClient.post<{ filepath: string }>('/api/v1/uploads/expense_receipts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setReceiptUrl(response.data.filepath);
      showSuccess('Receipt uploaded successfully!');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Receipt upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setCategory('OFFICE_SUPPLIES');
    setDescription('');
    setAmount(0);
    setGstAmount(0);
    setVendorId('');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setReferenceNumber('');
    setReceiptUrl(null);
  };

  const handleSubmit = async () => {
    if (!description) {
      showError('Please enter a description.');
      return;
    }
    if (amount <= 0) {
      showError('Please enter a valid expense amount.');
      return;
    }

    try {
      await createExpense.mutateAsync({
        company_id: companyId,
        vendor_id: vendorId || null,
        category: category,
        description: description,
        amount: amount,
        gst_amount: gstAmount,
        expense_date: expenseDate,
        status: 'DRAFT',
        reference_number: referenceNumber || null,
        receipt_url: receiptUrl || null,
      });
      showSuccess('Expense transaction logged successfully!');
      resetForm();
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to record expense.');
    }
  };

  return (
    <MuiDialog open={open} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>Record Expense Transaction</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="expense-category-select" shrink>Category *</InputLabel>
            <Select
              labelId="expense-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              label="Category *"
              notched
            >
              {Object.entries(CATEGORY_LABELS).map(([key, value]) => (
                <MenuItem key={key} value={key}>{value}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            label="Description *"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Monthly cloud hosting costs, office internet, etc."
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Grid container spacing={2}>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Total Amount (Incl. GST) *"
                type="number"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Input GST Amount"
                type="number"
                value={gstAmount}
                onChange={(e) => setGstAmount(parseFloat(e.target.value) || 0)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
          </Grid>
          <FormControl fullWidth size="small">
            <InputLabel id="vendor-select-expense" shrink>Vendor (Optional)</InputLabel>
            <Select
              labelId="vendor-select-expense"
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              label="Vendor (Optional)"
              displayEmpty
              notched
            >
              <MenuItem value="">Select Vendor</MenuItem>
              {vendors.map((v) => (
                <MenuItem key={v.id} value={v.id}>{v.vendor_name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            label="Expense Date"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            size="small"
            label="Reference Number"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="e.g. Bill #, invoice ID"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="outlined"
              component="label"
              startIcon={<Upload size={16} />}
              disabled={isUploading}
            >
              Upload Receipt
              <input type="file" hidden accept="image/*,application/pdf" onChange={handleFileUpload} />
            </Button>
            {isUploading && <Typography variant="caption">Uploading file...</Typography>}
            {receiptUrl && (
              <Typography variant="caption" color="success.main" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CheckCircle size={14} /> Receipt Attached
              </Typography>
            )}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton onClick={handleSubmit} loading={createExpense.isPending}>Record Expense</PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};
