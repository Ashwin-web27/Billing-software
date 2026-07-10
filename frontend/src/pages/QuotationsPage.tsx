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
} from '@mui/material';
import {
  Plus,
  Search,
  RotateCw,
  Eye,
  Trash2,
  FileText,
  Send,
  CheckCircle,
  XCircle,
  Clock,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useQuotations,
  useCreateQuotation,
  useUpdateQuotationStatus,
  useDeleteQuotation,
  useConvertQuotation,
} from '../hooks/useQuotations';
import { useCustomers } from '../hooks/useCustomers';
import { useProducts } from '../hooks/useProducts';
import { useTaxes } from '../hooks/useTaxes';
import { useNavigate } from 'react-router-dom';
import { PremiumCard, EmptyState } from '../components/Display';
import { PrimaryButton } from '../components/Button';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import type { Quotation, QuotationStatus, QuotationCreateInput } from '../types/quotation';
import { quotationApi } from '../api/quotation.api';
import { ShareDialog } from '../components/ShareDialog';
import { PdfPreviewDialog } from '../components/PdfPreviewDialog';


// ─── Helpers ────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<QuotationStatus, { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' }> = {
  DRAFT: { label: 'Draft', color: 'default' },
  SENT: { label: 'Sent', color: 'info' },
  ACCEPTED: { label: 'Accepted', color: 'success' },
  REJECTED: { label: 'Rejected', color: 'error' },
  EXPIRED: { label: 'Expired', color: 'warning' },
  CONVERTED: { label: 'Converted', color: 'secondary' },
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


// ─── Summary Card ────────────────────────────────────────────────────────
interface SummaryCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  delay?: number;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ title, value, icon, color, delay = 0 }) => (
  <PremiumCard delay={delay} sx={{ p: 2.5 }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500, mb: 0.5 }}>
          {title}
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          {value}
        </Typography>
      </Box>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: `${color}15`,
          color: color,
        }}
      >
        {icon}
      </Box>
    </Box>
  </PremiumCard>
);


// ─── Main Page ────────────────────────────────────────────────────────────
export const QuotationsPage: React.FC = () => {
  const { company } = useAuth();
  const { showSuccess, showError } = useFeedbackSnackbar();
  const navigate = useNavigate();
  const convertQuotation = useConvertQuotation();
  const [convertConfirmOpen, setConvertConfirmOpen] = useState(false);
  const [quotationToConvert, setQuotationToConvert] = useState<Quotation | null>(null);

  const handleStartConvert = (q: Quotation) => {
    setQuotationToConvert(q);
    setConvertConfirmOpen(true);
  };

  const handleConvertToInvoiceConfirm = async (data?: { due_date?: string; notes?: string }) => {
    if (!quotationToConvert) return;
    try {
      await convertQuotation.mutateAsync({
        id: quotationToConvert.id,
        data,
      });
      showSuccess(`Quotation ${quotationToConvert.quotation_number} successfully converted to finalized Invoice!`);
      setConvertConfirmOpen(false);
      setQuotationToConvert(null);
      setViewOpen(false);
      navigate('/invoices');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to convert quotation.');
    }
  };

  // Table state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy] = useState('created_at');
  const [sortOrder] = useState('desc');

  // Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewQuotation, setViewQuotation] = useState<Quotation | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [quotationToDelete, setQuotationToDelete] = useState<Quotation | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareQuotation, setShareQuotation] = useState<Quotation | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewQuotation, setPreviewQuotation] = useState<Quotation | null>(null);

  const { data: customerData } = useCustomers({ page: 1, page_size: 1000 });
  const customers = customerData?.items ?? [];

  // Fetch data
  const { data, isLoading, isFetching, refetch } = useQuotations({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch || undefined,
    status: statusFilter || undefined,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  const deleteQuotation = useDeleteQuotation();
  const updateStatus = useUpdateQuotationStatus();

  const quotations = data?.items ?? [];
  const total = data?.total ?? 0;

  // Summary stats
  const summaryStats = useMemo(() => {
    return {
      total: total,
      totalValue: data?.summary?.total_value ?? 0,
      pending: data?.summary?.pending ?? 0,
      accepted: data?.summary?.accepted ?? 0,
    };
  }, [data, total]);

  // ─── Handlers ──────────────────────────────────────────────────────────
  const handleView = (q: Quotation) => {
    setViewQuotation(q);
    setViewOpen(true);
  };

  const handleDeleteConfirm = (q: Quotation) => {
    setQuotationToDelete(q);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!quotationToDelete) return;
    try {
      await deleteQuotation.mutateAsync(quotationToDelete.id);
      showSuccess('Quotation deleted successfully.');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to delete quotation.');
    } finally {
      setDeleteConfirmOpen(false);
      setQuotationToDelete(null);
    }
  };

  const handleStatusChange = async (q: Quotation, newStatus: QuotationStatus) => {
    try {
      await updateStatus.mutateAsync({ id: q.id, data: { status: newStatus } });
      showSuccess(`Quotation marked as ${newStatus.toLowerCase()}.`);
      if (viewQuotation && viewQuotation.id === q.id) {
        setViewQuotation({ ...viewQuotation, status: newStatus });
      }
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to update status.');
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
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800 }}>
            Quotations
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            Create and manage sales quotations for your customers
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => refetch()} disabled={isFetching}>
              <RotateCw size={18} className={isFetching ? 'animate-spin' : ''} />
            </IconButton>
          </Tooltip>
          <PrimaryButton
            startIcon={<Plus size={18} />}
            onClick={() => setCreateOpen(true)}
          >
            New Quotation
          </PrimaryButton>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Total Quotations"
            value={summaryStats.total}
            icon={<FileText size={22} />}
            color="#2563EB"
            delay={0}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Total Value"
            value={formatCurrency(summaryStats.totalValue)}
            icon={<IndianRupee size={22} />}
            color="#059669"
            delay={0.05}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Pending"
            value={summaryStats.pending}
            icon={<Clock size={22} />}
            color="#D97706"
            delay={0.1}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Accepted"
            value={summaryStats.accepted}
            icon={<TrendingUp size={22} />}
            color="#7C3AED"
            delay={0.15}
          />
        </Grid>
      </Grid>

      {/* Filters */}
      <PremiumCard sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by quotation number, reference, or sales person..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={18} />
                    </InputAdornment>
                  )
                }
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              fullWidth
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="DRAFT">Draft</MenuItem>
              <MenuItem value="SENT">Sent</MenuItem>
              <MenuItem value="ACCEPTED">Accepted</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
              <MenuItem value="EXPIRED">Expired</MenuItem>
              <MenuItem value="CONVERTED">Converted</MenuItem>
            </TextField>
          </Grid>
        </Grid>
      </PremiumCard>

      {/* Table */}
      <PremiumCard>
        {(isLoading || isFetching) && <LinearProgress />}
        {!isLoading && quotations.length === 0 ? (
          <EmptyState
            title="No quotations found"
            description="Create your first quotation to get started."
            actionText="Create Quotation"
            onAction={() => setCreateOpen(true)}
            icon={<FileText size={48} strokeWidth={1.5} />}
          />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Quotation #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Valid Until</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Amount</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Items</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {quotations.map((q) => {
                    const statusCfg = STATUS_CONFIG[q.status];
                    return (
                      <TableRow
                        key={q.id}
                        hover
                        sx={{ cursor: 'pointer', '&:last-child td': { border: 0 } }}
                        onClick={() => handleView(q)}
                      >
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {q.quotation_number}
                          </Typography>
                          {q.reference_number && (
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              Ref: {q.reference_number}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{formatDate(q.quotation_date)}</TableCell>
                        <TableCell>
                          {q.valid_until ? formatDate(q.valid_until) : '—'}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={statusCfg.label}
                            color={statusCfg.color}
                            size="small"
                            sx={{ fontWeight: 600 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {formatCurrency(q.grand_total)}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          {q.items?.length ?? 0}
                        </TableCell>
                        <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                          <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center' }}>
                            <Tooltip title="View Details">
                              <IconButton size="small" onClick={() => handleView(q)}>
                                <Eye size={16} />
                              </IconButton>
                            </Tooltip>
                            {q.status === 'DRAFT' && (
                              <Tooltip title="Send">
                                <IconButton
                                  size="small"
                                  color="info"
                                  onClick={() => handleStatusChange(q, 'SENT')}
                                >
                                  <Send size={16} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {q.status === 'SENT' && (
                              <>
                                <Tooltip title="Mark Accepted">
                                  <IconButton
                                    size="small"
                                    color="success"
                                    onClick={() => handleStatusChange(q, 'ACCEPTED')}
                                  >
                                    <CheckCircle size={16} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Mark Rejected">
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleStatusChange(q, 'REJECTED')}
                                  >
                                    <XCircle size={16} />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {q.status === 'ACCEPTED' && (
                              <Tooltip title="Convert to Invoice">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  onClick={() => handleStartConvert(q)}
                                >
                                  <FileText size={16} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {q.status === 'CONVERTED' && q.invoice_number && (
                              <Tooltip title="View Invoice">
                                <IconButton
                                  size="small"
                                  color="success"
                                  onClick={() => navigate(`/invoices?search=${q.invoice_number}`)}
                                >
                                  <FileText size={16} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {q.status !== 'CONVERTED' && (
                              <Tooltip title="Delete">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => handleDeleteConfirm(q)}
                                >
                                  <Trash2 size={16} />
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

      {/* View Dialog */}
      <MuiDialog
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '16px' } } }}
      >
        {viewQuotation && (
          <>
            <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
              Quotation: {viewQuotation.quotation_number}
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Date</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {formatDate(viewQuotation.quotation_date)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Valid Until</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {viewQuotation.valid_until ? formatDate(viewQuotation.valid_until) : '—'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Status</Typography>
                  <Box sx={{ mt: 0.5 }}>
                    <Chip
                      label={STATUS_CONFIG[viewQuotation.status].label}
                      color={STATUS_CONFIG[viewQuotation.status].color}
                      size="small"
                    />
                  </Box>
                </Grid>
                <Grid size={{ xs: 6, md: 3 }}>
                  <Typography variant="caption" color="text.secondary">Sales Person</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {viewQuotation.sales_person || '—'}
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 2 }} />

              {/* Line Items Table */}
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>
                Line Items
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>#</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Qty</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Unit Price</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Discount</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">GST %</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Tax</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {viewQuotation.items.map((item, idx) => (
                      <TableRow key={item.id}>
                        <TableCell>{idx + 1}</TableCell>
                        <TableCell>{item.description || '—'}</TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="right">{formatCurrency(item.unit_price)}</TableCell>
                        <TableCell align="right">
                          {item.discount_percentage > 0 ? `${item.discount_percentage}%` : '—'}
                        </TableCell>
                        <TableCell align="right">{item.gst_rate}%</TableCell>
                        <TableCell align="right">{formatCurrency(item.tax_amount)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          {formatCurrency(item.line_total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              <Divider sx={{ my: 2 }} />

              {/* Totals */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Box sx={{ minWidth: 280 }}>
                  <Stack spacing={1}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                      <Typography variant="body2">{formatCurrency(viewQuotation.subtotal)}</Typography>
                    </Box>
                    {viewQuotation.discount_amount > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">
                          Discount {viewQuotation.discount_type === 'PERCENTAGE' ? `(${viewQuotation.discount_value}%)` : '(Flat)'}
                        </Typography>
                        <Typography variant="body2" color="error.main">
                          −{formatCurrency(viewQuotation.discount_amount)}
                        </Typography>
                      </Box>
                    )}
                    {viewQuotation.cgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">CGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewQuotation.cgst)}</Typography>
                      </Box>
                    )}
                    {viewQuotation.sgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">SGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewQuotation.sgst)}</Typography>
                      </Box>
                    )}
                    {viewQuotation.igst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">IGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewQuotation.igst)}</Typography>
                      </Box>
                    )}
                    {viewQuotation.round_off !== 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Round Off</Typography>
                        <Typography variant="body2">{formatCurrency(viewQuotation.round_off)}</Typography>
                      </Box>
                    )}
                    <Divider />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Grand Total</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
                        {formatCurrency(viewQuotation.grand_total)}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              </Box>

              {/* Notes */}
              {viewQuotation.notes && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Notes</Typography>
                  <Typography variant="body2">{viewQuotation.notes}</Typography>
                </Box>
              )}
              {viewQuotation.terms_conditions && (
                <Box sx={{ mt: 1 }}>
                  <Typography variant="caption" color="text.secondary">Terms & Conditions</Typography>
                  <Typography variant="body2">{viewQuotation.terms_conditions}</Typography>
                </Box>
              )}

              {viewQuotation.status === 'CONVERTED' && (
                <PremiumCard sx={{ p: 2, mt: 3, border: 1, borderColor: 'primary.light', bgcolor: 'primary.50' }}>
                  <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircle size={16} /> Created From Quotation Link
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Invoice Number</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {viewQuotation.invoice_number || '—'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Invoice Status</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {viewQuotation.invoice_status || '—'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Converted By / Date</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {viewQuotation.converted_by_name || 'System'} on{' '}
                        {viewQuotation.converted_at ? formatDate(viewQuotation.converted_at) : '—'}
                      </Typography>
                    </Grid>
                  </Grid>
                  {viewQuotation.invoice_number && (
                    <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-start' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        onClick={() => {
                          setViewOpen(false);
                          navigate(`/invoices?search=${viewQuotation.invoice_number}`);
                        }}
                      >
                        Open Invoice
                      </Button>
                    </Box>
                  )}
                </PremiumCard>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => {
                  setPreviewQuotation(viewQuotation);
                  setPreviewOpen(true);
                }}
              >
                View PDF
              </Button>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => {
                  const pdfUrl = quotationApi.getQuotationPdfUrl(viewQuotation.id);
                  window.open(pdfUrl, '_blank');
                }}
              >
                Download PDF
              </Button>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => {
                  setPreviewQuotation(viewQuotation);
                  setPreviewOpen(true);
                }}
              >
                Print
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={() => {
                  setShareQuotation(viewQuotation);
                  setShareOpen(true);
                }}
              >
                Share
              </Button>
              {viewQuotation.status === 'DRAFT' && (
                <Button
                  variant="contained"
                  color="info"
                  onClick={() => handleStatusChange(viewQuotation, 'SENT')}
                >
                  Send Quotation
                </Button>
              )}
              {viewQuotation.status === 'SENT' && (
                <>
                  <Button
                    variant="contained"
                    color="success"
                    onClick={() => handleStatusChange(viewQuotation, 'ACCEPTED')}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    onClick={() => handleStatusChange(viewQuotation, 'REJECTED')}
                  >
                    Reject
                  </Button>
                </>
              )}
              {(viewQuotation.status === 'REJECTED' || viewQuotation.status === 'EXPIRED') && (
                <Button
                  variant="outlined"
                  color="warning"
                  onClick={() => handleStatusChange(viewQuotation, 'DRAFT')}
                >
                  Reset to Draft
                </Button>
              )}
              {viewQuotation.status === 'ACCEPTED' && (
                <PrimaryButton
                  onClick={() => handleStartConvert(viewQuotation)}
                  loading={convertQuotation.isPending}
                >
                  Convert to Invoice
                </PrimaryButton>
              )}
              <Button onClick={() => setViewOpen(false)}>Close</Button>
            </DialogActions>
          </>
        )}
      </MuiDialog>

      {/* Create Quotation Dialog */}
      <CreateQuotationDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        companyId={company?.id || ''}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Delete Quotation"
        description={`Are you sure you want to delete quotation ${quotationToDelete?.quotation_number}? This action cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteConfirmOpen(false); setQuotationToDelete(null); }}
        confirmText="Delete"
        cancelText="Cancel"
      />

      {/* Convert to Invoice Dialog */}
      <ConvertToInvoiceDialog
        open={convertConfirmOpen}
        onClose={() => { setConvertConfirmOpen(false); setQuotationToConvert(null); }}
        onConfirm={handleConvertToInvoiceConfirm}
        quotationNumber={quotationToConvert?.quotation_number}
        loading={convertQuotation.isPending}
      />

      {/* Share Dialog */}
      <ShareDialog
        open={shareOpen}
        onClose={() => { setShareOpen(false); setShareQuotation(null); }}
        quotation={shareQuotation}
        customerEmail={shareQuotation ? (customers.find(c => c.id === shareQuotation.customer_id)?.email || '') : ''}
        customerPhone={shareQuotation ? (customers.find(c => c.id === shareQuotation.customer_id)?.phone || '') : ''}
      />

      {/* PDF Preview Dialog */}
      <PdfPreviewDialog
        open={previewOpen}
        onClose={() => { setPreviewOpen(false); setPreviewQuotation(null); }}
        quotation={previewQuotation}
      />
    </Box>
  );
};


// ─── Create Quotation Dialog ─────────────────────────────────────────────
interface CreateQuotationDialogProps {
  open: boolean;
  onClose: () => void;
  companyId: string;
}

interface LineItem {
  product_id: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_percentage: number;
  gst_rate: number;
}

const emptyLineItem: LineItem = {
  product_id: '',
  description: '',
  quantity: 1,
  unit: '',
  unit_price: 0,
  discount_percentage: 0,
  gst_rate: 0,
};

const dateInputSx = {
  '& input[type="date"]': {
    position: 'relative',
    minHeight: '1.4375em',
  },
  '& input[type="date"]::-webkit-calendar-picker-indicator': {
    cursor: 'pointer',
    position: 'absolute',
    right: 8,
    top: '50%',
    transform: 'translateY(-50%)',
    opacity: 1,
  }
};

const CreateQuotationDialog: React.FC<CreateQuotationDialogProps> = ({ open, onClose, companyId }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const createQuotation = useCreateQuotation();

  // Customer selection
  const { data: customerData } = useCustomers({ page: 1, page_size: 200 });
  const customers = customerData?.items ?? [];

  // Products
  const { data: productData } = useProducts({ page: 1, page_size: 500 });
  const products = productData?.items ?? [];

  // Taxes
  const { data: taxData } = useTaxes({ page: 1, page_size: 100, status: 'Active' });
  const taxes = taxData?.items ?? [];

  // Form state
  const [customerId, setCustomerId] = useState('');
  const [quotationDate, setQuotationDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [salesPerson, setSalesPerson] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FLAT' | ''>('');
  const [discountValue, setDiscountValue] = useState(0);
  const [notes, setNotes] = useState('');
  const [termsConditions, setTermsConditions] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([{ ...emptyLineItem }]);

  const handleProductChange = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setLineItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        product_id: productId,
        description: product.product_name,
        unit_price: product.selling_price ?? 0,
        gst_rate: product.gst_rate ?? 0,
        unit: product.unit_of_measure ?? '',
      };
      return copy;
    });
  };

  const handleLineItemChange = (index: number, field: keyof LineItem, value: string | number) => {
    setLineItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const addLineItem = () => setLineItems((prev) => [...prev, { ...emptyLineItem }]);

  const removeLineItem = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setCustomerId('');
    setQuotationDate(new Date().toISOString().slice(0, 10));
    setValidUntil('');
    setReferenceNumber('');
    setSalesPerson('');
    setDiscountType('');
    setDiscountValue(0);
    setNotes('');
    setTermsConditions('');
    setLineItems([{ ...emptyLineItem }]);
  };

  const handleSubmit = async () => {
    if (!customerId) {
      showError('Please select a customer.');
      return;
    }
    const validItems = lineItems.filter((li) => li.product_id);
    if (validItems.length === 0) {
      showError('Please add at least one item.');
      return;
    }

    const payload: QuotationCreateInput = {
      company_id: companyId,
      customer_id: customerId,
      quotation_date: quotationDate,
      valid_until: validUntil || null,
      reference_number: referenceNumber || null,
      sales_person: salesPerson || null,
      discount_type: discountType || null,
      discount_value: discountValue,
      notes: notes || null,
      terms_conditions: termsConditions || null,
      items: validItems.map((li) => ({
        product_id: li.product_id,
        description: li.description || undefined,
        quantity: li.quantity,
        unit: li.unit || undefined,
        unit_price: li.unit_price,
        discount_percentage: li.discount_percentage,
        gst_rate: li.gst_rate,
      })),
    };

    try {
      await createQuotation.mutateAsync(payload);
      showSuccess('Quotation created successfully!');
      resetForm();
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to create quotation.');
    }
  };

  // Live summary and calculations
  const { company } = useAuth();
  const selectedCustomer = useMemo(() => {
    return customers.find((c) => c.id === customerId);
  }, [customers, customerId]);

  const isIntraState = useMemo(() => {
    if (!company || !selectedCustomer) return true;
    const companyState = (company.state || '').toLowerCase().trim();
    const customerState = (selectedCustomer.billing_state || '').toLowerCase().trim();
    return companyState === customerState;
  }, [company, selectedCustomer]);

  const calculationSummary = useMemo(() => {
    let subtotalVal = 0;
    let totalLineDiscount = 0;

    const itemDetails = lineItems
      .filter((li) => li.product_id)
      .map((li) => {
        const qty = li.quantity;
        const price = li.unit_price;
        const lineSubtotal = qty * price;
        const lineDiscount = lineSubtotal * (li.discount_percentage / 100);
        subtotalVal += lineSubtotal;
        totalLineDiscount += lineDiscount;
        return {
          lineSubtotal,
          lineDiscount,
          gstRate: li.gst_rate,
        };
      });

    let overallDiscountVal = 0;
    if (discountType === 'PERCENTAGE' && discountValue > 0) {
      overallDiscountVal = subtotalVal * (discountValue / 100);
    } else if (discountType === 'FLAT' && discountValue > 0) {
      overallDiscountVal = Math.min(discountValue, subtotalVal);
    }

    let totalTax = 0;
    let cgstVal = 0;
    let sgstVal = 0;
    let igstVal = 0;

    itemDetails.forEach((item) => {
      const share = subtotalVal > 0 ? (item.lineSubtotal / subtotalVal) : 0;
      const apportionedDiscount = overallDiscountVal * share;
      const taxable = Math.max(0, item.lineSubtotal - item.lineDiscount - apportionedDiscount);
      const lineTax = taxable * (item.gstRate / 100);
      totalTax += lineTax;

      if (isIntraState) {
        const halfTax = Math.round((lineTax / 2) * 100) / 100;
        cgstVal += halfTax;
        sgstVal += halfTax;
      } else {
        igstVal += Math.round(lineTax * 100) / 100;
      }
    });

    subtotalVal = Math.round(subtotalVal * 100) / 100;
    totalLineDiscount = Math.round(totalLineDiscount * 100) / 100;
    overallDiscountVal = Math.round(overallDiscountVal * 100) / 100;
    totalTax = Math.round(totalTax * 100) / 100;
    cgstVal = Math.round(cgstVal * 100) / 100;
    sgstVal = Math.round(sgstVal * 100) / 100;
    igstVal = Math.round(igstVal * 100) / 100;

    const preRound = subtotalVal - overallDiscountVal + totalTax;
    const roundedGrandTotal = Math.round(preRound);
    const roundOffVal = Math.round((roundedGrandTotal - preRound) * 100) / 100;

    return {
      subtotal: subtotalVal,
      productDiscounts: totalLineDiscount,
      documentDiscount: overallDiscountVal,
      cgst: cgstVal,
      sgst: sgstVal,
      igst: igstVal,
      taxAmount: totalTax,
      roundOff: roundOffVal,
      grandTotal: roundedGrandTotal,
    };
  }, [lineItems, discountType, discountValue, isIntraState]);

  return (
    <MuiDialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: '16px' } } }}
    >
      <DialogTitle sx={{ fontWeight: 700 }}>Create New Quotation</DialogTitle>
      <DialogContent>
        {/* Header Fields */}
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <FormControl fullWidth size="small" variant="outlined">
              <InputLabel id="customer-select-label" shrink>Customer *</InputLabel>
              <Select
                labelId="customer-select-label"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                label="Customer *"
                displayEmpty
                notched
                inputProps={{ 'aria-label': 'Customer' }}
              >
                <MenuItem value="" disabled>Select Customer</MenuItem>
                {customers.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.customer_name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Quotation Date"
              type="date"
              value={quotationDate}
              onChange={(e) => setQuotationDate(e.target.value)}
              placeholder="MM/DD/YYYY"
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'aria-label': 'Quotation Date' }
              }}
              sx={dateInputSx}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Valid Until"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              placeholder="MM/DD/YYYY"
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'aria-label': 'Valid Until' }
              }}
              sx={dateInputSx}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Reference Number"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Enter reference number"
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'aria-label': 'Reference Number' }
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label="Sales Person"
              value={salesPerson}
              onChange={(e) => setSalesPerson(e.target.value)}
              placeholder="Enter sales person name"
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { 'aria-label': 'Sales Person' }
              }}
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 2 }} />

        {/* Line Items */}
        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Line Items</Typography>
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', mb: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, minWidth: 200 }}>Product</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Qty</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Price</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Disc %</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">GST %</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Subtotal</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {lineItems.map((li, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Select
                      fullWidth
                      size="small"
                      value={li.product_id}
                      onChange={(e) => handleProductChange(idx, e.target.value)}
                      displayEmpty
                      inputProps={{ 'aria-label': 'Product' }}
                    >
                      <MenuItem value="" disabled>Select Product</MenuItem>
                      {products.map((p) => (
                        <MenuItem key={p.id} value={p.id}>
                          {p.product_name}
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell align="right" sx={{ width: 80 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={li.quantity}
                      onChange={(e) => handleLineItemChange(idx, 'quantity', parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      slotProps={{
                        htmlInput: { min: 0.001, step: 1, 'aria-label': 'Quantity' }
                      }}
                      sx={{ width: 80 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ width: 100 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={li.unit_price}
                      onChange={(e) => handleLineItemChange(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      slotProps={{
                        htmlInput: { min: 0, step: 0.01, 'aria-label': 'Price' }
                      }}
                      sx={{ width: 100 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ width: 80 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={li.discount_percentage}
                      onChange={(e) => handleLineItemChange(idx, 'discount_percentage', parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      slotProps={{
                        htmlInput: { min: 0, max: 100, step: 0.5, 'aria-label': 'Discount Percentage' }
                      }}
                      sx={{ width: 80 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ width: 120 }}>
                    <Select
                      size="small"
                      value={li.gst_rate}
                      onChange={(e) => handleLineItemChange(idx, 'gst_rate', parseFloat(e.target.value as any) || 0)}
                      displayEmpty
                      fullWidth
                      inputProps={{ 'aria-label': 'GST Rate' }}
                    >
                      <MenuItem value={0}>0%</MenuItem>
                      {taxes.map((t) => (
                        <MenuItem key={t.id} value={t.tax_percentage}>
                          {t.tax_name} ({t.tax_percentage}%)
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatCurrency(li.quantity * li.unit_price * (1 - li.discount_percentage / 100))}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => removeLineItem(idx)}
                      disabled={lineItems.length <= 1}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Button size="small" startIcon={<Plus size={16} />} onClick={addLineItem}>
          Add Line Item
        </Button>

        <Divider sx={{ my: 2 }} />

        {/* Discount, Notes & Price Preview */}
        <Grid container spacing={3}>
          {/* Left Column: Discount + Notes */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small" variant="outlined">
                  <InputLabel id="discount-type-select-label" shrink>Discount Type</InputLabel>
                  <Select
                    labelId="discount-type-select-label"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FLAT' | '')}
                    label="Discount Type"
                    displayEmpty
                    notched
                    inputProps={{ 'aria-label': 'Discount Type' }}
                  >
                    <MenuItem value="">Select Discount Type</MenuItem>
                    <MenuItem value="PERCENTAGE">Percentage</MenuItem>
                    <MenuItem value="FLAT">Flat Amount</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label={discountType === 'PERCENTAGE' ? 'Discount %' : 'Discount Amount'}
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                  disabled={!discountType}
                  placeholder="0"
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { 'aria-label': discountType === 'PERCENTAGE' ? 'Discount Percentage' : 'Discount Amount' }
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  label="Notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter internal notes or instructions"
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { 'aria-label': 'Notes' }
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  label="Terms & Conditions"
                  value={termsConditions}
                  onChange={(e) => setTermsConditions(e.target.value)}
                  placeholder="Enter terms and conditions"
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { 'aria-label': 'Terms & Conditions' }
                  }}
                />
              </Grid>
            </Grid>
          </Grid>

          {/* Right Column: Price & Tax Preview */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: '14px',
                background: (theme) =>
                  theme.palette.mode === 'dark'
                    ? 'linear-gradient(135deg, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.9) 100%)'
                    : 'linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 100%)',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <IndianRupee size={16} /> Price & Tax Preview
              </Typography>
              <Stack spacing={1}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(calculationSummary.subtotal)}</Typography>
                </Box>
                {calculationSummary.productDiscounts > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Item Discounts</Typography>
                    <Typography variant="body2" color="error.main" sx={{ fontWeight: 600 }}>−{formatCurrency(calculationSummary.productDiscounts)}</Typography>
                  </Box>
                )}
                {calculationSummary.documentDiscount > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Doc. Discount {discountType === 'PERCENTAGE' ? `(${discountValue}%)` : '(Flat)'}
                    </Typography>
                    <Typography variant="body2" color="error.main" sx={{ fontWeight: 600 }}>−{formatCurrency(calculationSummary.documentDiscount)}</Typography>
                  </Box>
                )}
                <Divider />
                {calculationSummary.cgst > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">CGST</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(calculationSummary.cgst)}</Typography>
                  </Box>
                )}
                {calculationSummary.sgst > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">SGST</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(calculationSummary.sgst)}</Typography>
                  </Box>
                )}
                {calculationSummary.igst > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">IGST</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(calculationSummary.igst)}</Typography>
                  </Box>
                )}
                {calculationSummary.taxAmount === 0 && calculationSummary.subtotal > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Tax</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(0)}</Typography>
                  </Box>
                )}
                {calculationSummary.roundOff !== 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Round Off</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatCurrency(calculationSummary.roundOff)}</Typography>
                  </Box>
                )}
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 0.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Grand Total</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, color: 'primary.main' }}>
                    {formatCurrency(calculationSummary.grandTotal)}
                  </Typography>
                </Box>
                {selectedCustomer && (
                  <Box sx={{ mt: 1, p: 1, borderRadius: '8px', bgcolor: isIntraState ? 'success.50' : 'info.50', border: '1px solid', borderColor: isIntraState ? 'success.200' : 'info.200' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: isIntraState ? 'success.main' : 'info.main' }}>
                      {isIntraState ? '✓ Intra-state (CGST + SGST)' : '✓ Inter-state (IGST)'}
                    </Typography>
                  </Box>
                )}
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton
          onClick={handleSubmit}
          loading={createQuotation.isPending}
        >
          Create Quotation
        </PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};


// ─── Convert To Invoice Dialog ───────────────────────────────────────────
interface ConvertToInvoiceDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: { due_date?: string; notes?: string }) => void;
  quotationNumber?: string;
  loading?: boolean;
}

const ConvertToInvoiceDialog: React.FC<ConvertToInvoiceDialogProps> = ({
  open,
  onClose,
  onConfirm,
  quotationNumber,
  loading = false,
}) => {
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const handleConfirm = () => {
    onConfirm({
      due_date: dueDate || undefined,
      notes: notes || undefined,
    });
  };

  return (
    <MuiDialog
      open={open}
      onClose={loading ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: '16px' } } }}
    >
      <DialogTitle sx={{ fontWeight: 700 }}>Convert to Invoice</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
          Convert quotation <strong>{quotationNumber}</strong> into a Sales Invoice? This action will copy all items, preserve taxes and discounts, update quotation status, and link them together.
        </Typography>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            fullWidth
            size="small"
            label="Invoice Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            placeholder="MM/DD/YYYY"
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { 'aria-label': 'Invoice Due Date' }
            }}
            sx={dateInputSx}
          />
          <TextField
            fullWidth
            multiline
            rows={3}
            size="small"
            label="Invoice Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Enter notes for this invoice (optional)"
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { 'aria-label': 'Invoice Notes' }
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <PrimaryButton onClick={handleConfirm} loading={loading}>
          Convert to Invoice
        </PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};
