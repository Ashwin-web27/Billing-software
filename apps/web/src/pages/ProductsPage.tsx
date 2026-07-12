import React, { useState, useDeferredValue } from 'react';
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
  LinearProgress,
} from '@mui/material';
import {
  Plus,
  Search,
  RotateCw,
  Download,
  Eye,
  Edit2,
  Trash2,
  Package,
  CheckCircle,
  IndianRupee,
  AlertTriangle,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import {
  useProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useInventoryValuation,
} from '../hooks/useProducts';
import { ProductForm } from '../components/ProductForm';
import { ProductDrawer } from '../components/ProductDrawer';
import { PremiumCard, EmptyState } from '../components/Display';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { PrimaryButton } from '../components/Button';
import type { Product } from '../types/product';
import type { ProductFormValues } from '../utils/product.validation';

export const ProductsPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';

  // Search & Filter State
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  const sortBy = 'created_date';
  const sortOrder = 'desc';

  // Modal & Drawer State
  const [formOpen, setFormOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Fetch product list
  const { data, isLoading, isFetching, refetch } = useProducts({
    page,
    page_size: pageSize,
    search: deferredSearch,
    product_type: typeFilter || undefined,
    category: categoryFilter || undefined,
    stock_availability: stockFilter as any || undefined,
    status: statusFilter || undefined,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  // Fetch valuation metrics
  const { data: valuationData, isLoading: isLoadingValuation, refetch: refetchValuation } = useInventoryValuation();

  // Mutations
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const deleteMutation = useDeleteProduct();

  const handleCreateOrUpdate = async (values: ProductFormValues) => {
    try {
      if (selectedProduct) {
        await updateMutation.mutateAsync({
          id: selectedProduct.id,
          data: values,
        });
        showSuccess('Product / Service details updated successfully!');
      } else {
        await createMutation.mutateAsync(values);
        showSuccess('New Product / Service registered successfully!');
      }
      setFormOpen(false);
      setSelectedProduct(null);
      refetchValuation();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'An error occurred while saving.');
    }
  };

  const handleDelete = async () => {
    if (!productToDelete) return;
    try {
      const response = await deleteMutation.mutateAsync(productToDelete.id);
      if (response.status === 'INACTIVE') {
        showSuccess('Product has linked transactions. Marked as INACTIVE.');
      } else {
        showSuccess('Product deleted successfully.');
      }
      setDeleteConfirmOpen(false);
      setProductToDelete(null);
      refetchValuation();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'An error occurred while deleting.');
    }
  };

  const handleExportCSV = () => {
    if (!data?.items || data.items.length === 0) {
      showError('No products available to export.');
      return;
    }

    const headers = [
      'Product Code',
      'Name',
      'Type',
      'SKU',
      'Barcode',
      'Category',
      'GST Rate (%)',
      'Purchase Price',
      'Selling Price',
      'MRP',
      'Current Stock',
      'Warehouse',
      'Status',
    ];

    const rows = data.items.map((p) => [
      p.product_code,
      p.product_name,
      p.product_type,
      p.sku,
      p.barcode || '',
      p.category || '',
      p.gst_rate,
      p.purchase_price,
      p.selling_price,
      p.mrp,
      p.product_type === 'Product' ? p.current_stock : 'N/A',
      p.warehouse_name || '',
      p.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Products_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('CSV export initiated.');
  };

  // Helper values for categories from local dataset
  const uniqueCategories = data?.items
    ? Array.from(new Set(data.items.map((p) => p.category).filter(Boolean)))
    : [];

  const totalItems = data?.total || 0;
  const valuation = valuationData?.total_cost_valuation || 0;
  const lowStockCount = data?.items.filter(
    (p) => p.product_type === 'Product' && p.current_stock <= p.reorder_level
  ).length || 0;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(val);
  };

  return (
    <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 'bold' }} color="text.primary">
            Products & Services
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your inventory items, billing services, pricing and stock ledger movements.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Tooltip title="Refresh Listing">
            <IconButton onClick={() => { refetch(); refetchValuation(); }} sx={{ border: '1px solid', borderColor: 'divider' }}>
              <RotateCw size={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Export to CSV">
            <IconButton onClick={handleExportCSV} sx={{ border: '1px solid', borderColor: 'divider' }}>
              <Download size={18} />
            </IconButton>
          </Tooltip>
          <PrimaryButton
            startIcon={<Plus size={18} />}
            onClick={() => {
              setSelectedProduct(null);
              setFormOpen(true);
            }}
          >
            Add Product / Service
          </PrimaryButton>
        </Box>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: 'primary.light', color: 'primary.main' }}>
              <Package size={24} />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Total Catalogue Items</Typography>
              <Typography variant="h5" sx={{ fontWeight: 'bold' }}>{totalItems}</Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: 'success.light', color: 'success.main' }}>
              <IndianRupee size={24} />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Asset Valuation (Cost)</Typography>
              <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                {isLoadingValuation ? 'Calculating...' : formatCurrency(valuation)}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: 'warning.light', color: 'warning.main' }}>
              <AlertTriangle size={24} />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Low Stock Items</Typography>
              <Typography variant="h5" sx={{ fontWeight: 'bold', color: 'warning.main' }}>{lowStockCount}</Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: 'info.light', color: 'info.main' }}>
              <CheckCircle size={24} />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Active Listings</Typography>
              <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                {data?.items.filter((p) => p.status === 'ACTIVE').length || 0}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Filter and Search Bar */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Box sx={{ flex: '1 1 300px' }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by name, SKU, barcode, brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
          <Box sx={{ flex: '1 1 150px' }}>
            <TextField
              fullWidth
              select
              size="small"
              label="Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="Product">Product</MenuItem>
              <MenuItem value="Service">Service</MenuItem>
            </TextField>
          </Box>
          <Box sx={{ flex: '1 1 150px' }}>
            <TextField
              fullWidth
              select
              size="small"
              label="Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <MenuItem value="">All Categories</MenuItem>
              {uniqueCategories.map((cat) => (
                <MenuItem key={cat} value={cat!}>{cat}</MenuItem>
              ))}
            </TextField>
          </Box>
          <Box sx={{ flex: '1 1 150px' }}>
            <TextField
              fullWidth
              select
              size="small"
              label="Stock Level"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
            >
              <MenuItem value="">All Stock Levels</MenuItem>
              <MenuItem value="in_stock">In Stock</MenuItem>
              <MenuItem value="out_of_stock">Out of Stock</MenuItem>
            </TextField>
          </Box>
          <Box sx={{ flex: '1 1 150px' }}>
            <TextField
              fullWidth
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="ACTIVE">ACTIVE</MenuItem>
              <MenuItem value="INACTIVE">INACTIVE</MenuItem>
            </TextField>
          </Box>
        </Box>
      </Paper>

      {/* Main Listing Grid */}
      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px', overflow: 'hidden' }}>
        {(isLoading || isFetching) && <LinearProgress />}
        <Table>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell>Code / SKU</TableCell>
              <TableCell>Product / Service Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Category</TableCell>
              <TableCell align="right">Purchase (₹)</TableCell>
              <TableCell align="right">Selling (₹)</TableCell>
              <TableCell align="right">Stock Level</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                  <Typography variant="body2" color="text.secondary">
                    Loading products...
                  </Typography>
                </TableCell>
              </TableRow>
            ) : !data || data.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                  <EmptyState
                    title="No Items Found"
                    description="Get started by creating your first product or service billing item."
                    actionText="Create Product"
                    onAction={() => setFormOpen(true)}
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((prod) => (
                <TableRow key={prod.id} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{prod.product_code}</Typography>
                    <Typography variant="caption" color="text.secondary">SKU: {prod.sku}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 'medium' }}>{prod.product_name}</Typography>
                    <Typography variant="caption" color="text.secondary">{prod.brand || 'No brand'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={prod.product_type}
                      size="small"
                      variant="outlined"
                      color={prod.product_type === 'Product' ? 'primary' : 'secondary'}
                    />
                  </TableCell>
                  <TableCell>{prod.category || '-'}</TableCell>
                  <TableCell align="right">{formatCurrency(prod.purchase_price)}</TableCell>
                  <TableCell align="right">{formatCurrency(prod.selling_price)}</TableCell>
                  <TableCell align="right">
                    {prod.product_type === 'Product' ? (
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 'bold',
                            color:
                              prod.current_stock <= 0
                                ? 'error.main'
                                : prod.current_stock <= prod.reorder_level
                                ? 'warning.main'
                                : 'text.primary',
                          }}
                        >
                          {prod.current_stock} {prod.unit_of_measure}
                        </Typography>
                        {prod.current_stock <= prod.reorder_level && (
                          <Typography variant="caption" sx={{ color: 'warning.main', fontSize: '10px' }}>
                            Low Stock
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        N/A (Service)
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={prod.status}
                      size="small"
                      color={prod.status === 'ACTIVE' ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                      <Tooltip title="View Details">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => {
                            setViewProduct(prod);
                            setDrawerOpen(true);
                          }}
                        >
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit Product">
                        <IconButton
                          size="small"
                          color="info"
                          onClick={() => {
                            setSelectedProduct(prod);
                            setFormOpen(true);
                          }}
                        >
                          <Edit2 size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={isAdmin ? 'Delete Product' : 'Only admins can delete products'}>
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={!isAdmin}
                            onClick={() => {
                              setProductToDelete(prod);
                              setDeleteConfirmOpen(true);
                            }}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination Footer */}
        {data && data.items.length > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              Page {data.page} of {data.total_pages} ({data.total} records total)
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField
                select
                label="Per Page"
                size="small"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                sx={{ width: 120 }}
              >
                <MenuItem value={10}>10 records</MenuItem>
                <MenuItem value={25}>25 records</MenuItem>
                <MenuItem value={50}>50 records</MenuItem>
                <MenuItem value={100}>100 records</MenuItem>
              </TextField>
              <Tooltip title="Previous Page">
                <span>
                  <IconButton disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                    &lt;
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Next Page">
                <span>
                  <IconButton disabled={page === data.total_pages} onClick={() => setPage(p => Math.min(data.total_pages, p + 1))}>
                    &gt;
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          </Box>
        )}
      </TableContainer>

      {/* Product Add/Edit Modal */}
      <MuiDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{
          backdrop: {
            style: {
              backdropFilter: 'blur(3px)',
              backgroundColor: 'rgba(15, 23, 42, 0.4)',
            },
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 'bold' }}>
          {selectedProduct ? `Edit ${selectedProduct.product_name}` : 'Add New Product / Service'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>
            <ProductForm
              product={selectedProduct}
              onSave={handleCreateOrUpdate}
              onCancel={() => setFormOpen(false)}
              loading={createMutation.isPending || updateMutation.isPending}
            />
          </Box>
        </DialogContent>
      </MuiDialog>

      {/* Product Details Drawer */}
      <ProductDrawer
        product={viewProduct}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setViewProduct(null);
        }}
      />

      {/* Product Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Confirm Product Deletion"
        description={`Are you sure you want to delete product "${productToDelete?.product_name}"? If it has linked purchase orders, invoices, or stock ledger entries, this action will mark it as INACTIVE instead.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setProductToDelete(null);
        }}
      />
    </Box>
  );
};
