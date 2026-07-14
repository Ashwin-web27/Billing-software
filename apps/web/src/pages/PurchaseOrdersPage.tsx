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
  Truck,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  usePurchaseOrders,
  useCreatePurchaseOrder,
  useUpdatePurchaseOrder,
  useDeletePurchaseOrder,
} from '../hooks/usePurchaseOrders';
import { useVendors } from '../hooks/useVendors';
import { useProducts } from '../hooks/useProducts';
import { PremiumCard, EmptyState } from '../components/Display';
import { PrimaryButton } from '../components/Button';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import type { PurchaseOrder, PoStatus } from '../types/purchase_order';

const STATUS_CONFIG: Record<PoStatus, { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' }> = {
  DRAFT: { label: 'Draft', color: 'default' },
  SENT: { label: 'Sent', color: 'info' },
  PARTIALLY_RECEIVED: { label: 'Partially Received', color: 'warning' },
  RECEIVED: { label: 'Received', color: 'success' },
  CANCELLED: { label: 'Cancelled', color: 'error' },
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

export const PurchaseOrdersPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewPO, setViewPO] = useState<PurchaseOrder | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [poToDelete, setPoToDelete] = useState<PurchaseOrder | null>(null);

  // Fetch lists
  const { data: vendorData } = useVendors({ page: 1, page_size: 200 });
  const vendors = vendorData?.items ?? [];

  const { data, isLoading, isFetching, refetch } = usePurchaseOrders({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch || undefined,
    vendor_id: vendorFilter || undefined,
    status: (statusFilter as any) || undefined,
  });

  const createPO = useCreatePurchaseOrder();
  const updatePO = useUpdatePurchaseOrder();
  const deletePO = useDeletePurchaseOrder();

  const purchaseOrders = data?.items ?? [];
  const total = data?.total ?? 0;

  // Aggregate Metrics
  const summaryStats = useMemo(() => {
    const totalVal = purchaseOrders.reduce((sum, po) => sum + Number(po.total_amount), 0);
    const receivedVal = purchaseOrders.filter(po => po.status === 'RECEIVED').reduce((sum, po) => sum + Number(po.total_amount), 0);
    return {
      totalCount: total,
      totalValue: totalVal,
      receivedValue: receivedVal,
    };
  }, [purchaseOrders, total]);

  // Handlers
  const handleView = (po: PurchaseOrder) => {
    setViewPO(po);
    setViewOpen(true);
  };

  const handleStatusChange = async (po: PurchaseOrder, newStatus: PoStatus) => {
    try {
      await updatePO.mutateAsync({
        id: po.id,
        data: { status: newStatus },
      });
      showSuccess(`Purchase Order ${po.po_number} status updated to ${STATUS_CONFIG[newStatus].label}.`);
      // Update details dialog if currently viewed
      if (viewPO && viewPO.id === po.id) {
        setViewPO(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to update Purchase Order.');
    }
  };

  const handleDeleteConfirm = (po: PurchaseOrder) => {
    setPoToDelete(po);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!poToDelete) return;
    try {
      await deletePO.mutateAsync(poToDelete.id);
      showSuccess('Draft Purchase Order deleted successfully.');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to delete Purchase Order.');
    } finally {
      setDeleteConfirmOpen(false);
      setPoToDelete(null);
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
            Purchase Orders
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Issue purchase orders to wholesale vendors, track order receipt status, and replenish inventory.
          </Typography>
        </Box>
        <PrimaryButton startIcon={<Plus size={18} />} onClick={() => setCreateOpen(true)}>
          New Purchase Order
        </PrimaryButton>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.light', p: 1 }}><FileText size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total POs Issued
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
                Total Order Value
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.totalValue)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><Truck size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Inventory Replenished
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {formatCurrency(summaryStats.receivedValue)}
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
              placeholder="Search PO #..."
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
              <MenuItem value="SENT">Sent</MenuItem>
              <MenuItem value="PARTIALLY_RECEIVED">Partially Received</MenuItem>
              <MenuItem value="RECEIVED">Received</MenuItem>
              <MenuItem value="CANCELLED">Cancelled</MenuItem>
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

      {/* PO List Table */}
      <PremiumCard>
        {isLoading && <LinearProgress />}
        {!isLoading && purchaseOrders.length === 0 ? (
          <EmptyState
            title="No purchase orders found"
            description=" Replenish inventory levels by drafting Purchase Orders. Click New Purchase Order to start."
            actionText="New Purchase Order"
            onAction={() => setCreateOpen(true)}
            icon={<Truck size={48} />}
          />
        ) : (
          <>
            <TableContainer>
              <Table sx={{ minWidth: 800 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>PO #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Vendor</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Subtotal</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">GST Splits</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="right">Total Amount</TableCell>
                    <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {purchaseOrders
                    .map((po) => {
                      const vendor = vendors.find((v) => v.id === po.vendor_id);
                      return (
                        <TableRow key={po.id} hover onClick={() => handleView(po)} sx={{ cursor: 'pointer' }}>
                          <TableCell sx={{ fontWeight: 650 }}>{po.po_number}</TableCell>
                          <TableCell>{vendor?.vendor_name || 'Loading...'}</TableCell>
                          <TableCell>{formatDate(po.po_date)}</TableCell>
                          <TableCell>
                            <Chip
                              label={STATUS_CONFIG[po.status].label}
                              color={STATUS_CONFIG[po.status].color}
                              size="small"
                              sx={{ fontWeight: 700 }}
                            />
                          </TableCell>
                          <TableCell align="right">{formatCurrency(po.subtotal)}</TableCell>
                          <TableCell align="right" sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                            {Number(po.igst) > 0 ? `IGST: ${formatCurrency(Number(po.igst))}` : `CGST+SGST: ${formatCurrency(Number(po.cgst) + Number(po.sgst))}`}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600, color: 'primary.main' }}>
                            {formatCurrency(po.total_amount)}
                          </TableCell>
                          <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                            <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center' }}>
                              <Tooltip title="View Details">
                                <IconButton size="small" onClick={() => handleView(po)}>
                                  <Eye size={16} />
                                </IconButton>
                              </Tooltip>
                              {(po.status === 'DRAFT' || po.status === 'SENT' || po.status === 'PARTIALLY_RECEIVED') && (
                                <Tooltip title="Mark Received (Increment Stock)">
                                  <IconButton size="small" color="success" onClick={() => handleStatusChange(po, 'RECEIVED')}>
                                    <CheckCircle size={16} />
                                  </IconButton>
                                </Tooltip>
                              )}
                              {po.status === 'DRAFT' && (
                                <Tooltip title="Delete">
                                  <IconButton size="small" color="error" onClick={() => handleDeleteConfirm(po)}>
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

      {/* PO Details Dialog */}
      <MuiDialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
        {viewPO && (
          <>
            <DialogTitle sx={{ fontWeight: 800, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>Purchase Order: {viewPO.po_number}</Box>
              {viewPO.status === 'RECEIVED' || viewPO.status === 'CANCELLED' ? (
                <Chip
                  label={STATUS_CONFIG[viewPO.status].label}
                  color={STATUS_CONFIG[viewPO.status].color}
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              ) : (
                <FormControl size="small" sx={{ minWidth: 160 }}>
                  <InputLabel id="status-select-label">Status</InputLabel>
                  <Select
                    labelId="status-select-label"
                    value={viewPO.status}
                    label="Status"
                    onChange={(e) => handleStatusChange(viewPO, e.target.value as PoStatus)}
                    sx={{ fontWeight: 700 }}
                  >
                    {viewPO.status === 'DRAFT' && <MenuItem value="DRAFT">Draft</MenuItem>}
                    {viewPO.status === 'DRAFT' && <MenuItem value="SENT">Sent</MenuItem>}
                    {viewPO.status === 'DRAFT' && <MenuItem value="RECEIVED">Received</MenuItem>}
                    {viewPO.status === 'DRAFT' && <MenuItem value="CANCELLED">Cancelled</MenuItem>}

                    {viewPO.status === 'SENT' && <MenuItem value="SENT">Sent</MenuItem>}
                    {viewPO.status === 'SENT' && <MenuItem value="PARTIALLY_RECEIVED">Partially Received</MenuItem>}
                    {viewPO.status === 'SENT' && <MenuItem value="RECEIVED">Received</MenuItem>}
                    {viewPO.status === 'SENT' && <MenuItem value="CANCELLED">Cancelled</MenuItem>}

                    {viewPO.status === 'PARTIALLY_RECEIVED' && <MenuItem value="PARTIALLY_RECEIVED">Partially Received</MenuItem>}
                    {viewPO.status === 'PARTIALLY_RECEIVED' && <MenuItem value="RECEIVED">Received</MenuItem>}
                    {viewPO.status === 'PARTIALLY_RECEIVED' && <MenuItem value="CANCELLED">Cancelled</MenuItem>}
                  </Select>
                </FormControl>
              )}
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid size={{ xs: 6, md: 4 }}>
                  <Typography variant="caption" color="text.secondary">Vendor</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {vendors.find(v => v.id === viewPO.vendor_id)?.vendor_name || 'Loading...'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 4 }}>
                  <Typography variant="caption" color="text.secondary">PO Date</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(viewPO.po_date)}</Typography>
                </Grid>
                <Grid size={{ xs: 6, md: 4 }}>
                  <Typography variant="caption" color="text.secondary">Created Date</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatDate(viewPO.created_at)}</Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Order Items</Typography>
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
                    {viewPO.items.map((item, idx) => (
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

              {/* Totals */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Box sx={{ minWidth: 300 }}>
                  <Stack spacing={1.25}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                      <Typography variant="body2">{formatCurrency(viewPO.subtotal)}</Typography>
                    </Box>
                    {viewPO.cgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">CGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewPO.cgst)}</Typography>
                      </Box>
                    )}
                    {viewPO.sgst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">SGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewPO.sgst)}</Typography>
                      </Box>
                    )}
                    {viewPO.igst > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">IGST</Typography>
                        <Typography variant="body2">{formatCurrency(viewPO.igst)}</Typography>
                      </Box>
                    )}
                    <Divider />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Total PO Value</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, color: 'primary.main' }}>
                        {formatCurrency(viewPO.total_amount)}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              {(viewPO.status === 'DRAFT' || viewPO.status === 'SENT' || viewPO.status === 'PARTIALLY_RECEIVED') && (
                <PrimaryButton startIcon={<CheckCircle size={16} />} onClick={() => handleStatusChange(viewPO, 'RECEIVED')}>
                  Mark PO Received
                </PrimaryButton>
              )}
              <Button onClick={() => setViewOpen(false)}>Close</Button>
            </DialogActions>
          </>
        )}
      </MuiDialog>

      {/* Create PO Dialog */}
      <CreatePoDialog open={createOpen} onClose={() => setCreateOpen(false)} vendors={vendors} />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Delete Purchase Order Draft"
        description={`Are you sure you want to delete PO draft ${poToDelete?.po_number}? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteConfirmOpen(false); setPoToDelete(null); }}
        confirmText="Delete"
        cancelText="Cancel"
      />
    </Box>
  );
};

// ─── Create Purchase Order Dialog ────────────────────────────────────────
interface CreatePoDialogProps {
  open: boolean;
  onClose: () => void;
  vendors: any[];
}

const CreatePoDialog: React.FC<CreatePoDialogProps> = ({ open, onClose, vendors }) => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const createPO = useCreatePurchaseOrder();
  const { data: productData } = useProducts({ page: 1, page_size: 500 });
  const products = productData?.items ?? [];

  // Form State
  const [vendorId, setVendorId] = useState('');
  const [poDate, setPoDate] = useState(new Date().toISOString().slice(0, 10));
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
        unit_price: product.cost_price ?? 0,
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
    setVendorId('');
    setPoDate(new Date().toISOString().slice(0, 10));
    setItems([{ product_id: '', quantity: 1, unit_price: 0 }]);
  };

  const handleSubmit = async () => {
    if (!vendorId) {
      showError('Please select a vendor.');
      return;
    }
    const validItems = items.filter((item) => item.product_id);
    if (validItems.length === 0) {
      showError('Please add at least one valid product.');
      return;
    }

    try {
      await createPO.mutateAsync({
        vendor_id: vendorId,
        po_date: poDate,
        items: validItems,
      });
      showSuccess('Purchase Order draft created successfully!');
      resetForm();
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to create Purchase Order.');
    }
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  return (
    <MuiDialog open={open} onClose={onClose} maxWidth="lg" fullWidth slotProps={{ paper: { sx: { borderRadius: '16px' } } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>Create Purchase Order Draft</DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <FormControl fullWidth size="small">
              <InputLabel id="vendor-select-label-po" shrink>Vendor *</InputLabel>
              <Select
                labelId="vendor-select-label-po"
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                label="Vendor *"
                displayEmpty
                notched
              >
                <MenuItem value="" disabled>Select Vendor</MenuItem>
                {vendors.map((v) => (
                  <MenuItem key={v.id} value={v.id}>{v.vendor_name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              size="small"
              label="PO Date"
              type="date"
              value={poDate}
              onChange={(e) => setPoDate(e.target.value)}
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
                      onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value, 10) || 0)}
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

        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="body2" color="text.secondary">Estimated Subtotal</Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, color: 'primary.main' }}>{formatCurrency(subtotal)}</Typography>
          <Typography variant="caption" color="text.secondary">GST will be calculated dynamically on the server based on vendor state.</Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <PrimaryButton onClick={handleSubmit} loading={createPO.isPending}>Create PO Draft</PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};
