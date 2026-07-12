import React, { useState } from 'react';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Grid,
  Chip,
  Paper,
  Tabs,
  Tab,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { X, Package, Clock } from 'lucide-react';
import type { Product } from '../types/product';
import { useProductHistory } from '../hooks/useProducts';
import { useVendors } from '../hooks/useVendors';

interface ProductDrawerProps {
  product: Product | null;
  open: boolean;
  onClose: () => void;
}

export const ProductDrawer: React.FC<ProductDrawerProps> = ({ product, open, onClose }) => {
  const [activeTab, setActiveTab] = useState(0);

  // Fetch product movement history
  const { data: historyData, isLoading: isLoadingHistory } = useProductHistory(
    product?.id || '',
    { page_size: 20 }
  );

  // Fetch vendors to resolve vendor name
  const { data: vendorsData } = useVendors({ page_size: 1000 });

  if (!product) return null;

  const getPreferredVendorName = () => {
    if (!product.preferred_vendor_id || !vendorsData) return 'None';
    const vendor = vendorsData.items.find((v) => v.id === product.preferred_vendor_id);
    return vendor ? `${vendor.vendor_name} (${vendor.vendor_code})` : 'Unknown Vendor';
  };

  const getStatusColor = (status: string) => {
    return status === 'ACTIVE' ? 'success' : 'default';
  };

  const getStockColor = (stock: number, reorder: number) => {
    if (product.product_type === 'Service') return 'default';
    if (stock <= 0) return 'error';
    if (stock <= reorder) return 'warning';
    return 'success';
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(val);
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: {
          style: {
            backdropFilter: 'blur(3px)',
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
          },
        },
        paper: {
          sx: {
            width: { xs: '100%', sm: 600 },
            borderRadius: { xs: 0, sm: '16px 0 0 16px' },
            boxShadow: '-8px 0 24px rgba(15, 23, 42, 0.08)',
          },
        },
      }}
    >
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <Box
          sx={{
            p: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid',
            borderColor: 'divider',
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '12px',
                backgroundColor: 'primary.light',
                color: 'primary.main',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Package size={24} />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 'bold' }} color="text.primary">
                {product.product_name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {product.product_code} • {product.product_type}
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} edge="end" sx={{ color: 'text.secondary' }}>
            <X size={20} />
          </IconButton>
        </Box>

        {/* Navigation Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, idx) => setActiveTab(idx)}>
            <Tab label="Details" icon={<FileTextIcon size={16} />} iconPosition="start" />
            {product.product_type === 'Product' && (
              <Tab label="Stock Ledger History" icon={<Clock size={16} />} iconPosition="start" />
            )}
          </Tabs>
        </Box>

        {/* Drawer Scrollable Content */}
        <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
          {/* Details Tab */}
          {activeTab === 0 && (
            <Grid container spacing={3}>
              {/* Overview Cards */}
              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                  <Chip
                    label={product.status}
                    color={getStatusColor(product.status)}
                    variant="filled"
                    size="small"
                  />
                  {product.product_type === 'Product' && (
                    <Chip
                      label={
                        product.current_stock <= 0
                          ? 'Out of Stock'
                          : product.current_stock <= product.reorder_level
                          ? 'Low Stock'
                          : 'In Stock'
                      }
                      color={getStockColor(product.current_stock, product.reorder_level) as any}
                      variant="filled"
                      size="small"
                    />
                  )}
                </Box>
              </Grid>

              {/* Basic Details Section */}
              <Grid size={{ xs: 12 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }} gutterBottom color="primary">
                    Product Details
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">SKU</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'medium' }}>{product.sku}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Barcode</Typography>
                      <Typography variant="body2">{product.barcode || 'N/A'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Category</Typography>
                      <Typography variant="body2">{product.category || 'N/A'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Brand</Typography>
                      <Typography variant="body2">{product.brand || 'N/A'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <Typography variant="caption" color="text.secondary">Description</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {product.description || 'No description provided.'}
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>

              {/* Commercials Section */}
              <Grid size={{ xs: 12 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }} gutterBottom color="primary">
                    Pricing & Taxation
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Purchase Price</Typography>
                      <Typography variant="body2" color="error.main" sx={{ fontWeight: 'medium' }}>
                        {formatCurrency(product.purchase_price)}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Selling Price</Typography>
                      <Typography variant="body2" color="success.main" sx={{ fontWeight: 'medium' }}>
                        {formatCurrency(product.selling_price)}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">MRP</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                        {formatCurrency(product.mrp)}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">GST Rate</Typography>
                      <Typography variant="body2">{product.gst_rate}%</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">HSN/SAC Code</Typography>
                      <Typography variant="body2">{product.hsn_sac_code}</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">UOM</Typography>
                      <Typography variant="body2">{product.unit_of_measure}</Typography>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>

              {/* Stock Details Section (Product only) */}
              {product.product_type === 'Product' && (
                <Grid size={{ xs: 12 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }} gutterBottom color="primary">
                      Stock Status & Limits
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Current Stock</Typography>
                        <Typography variant="body1" sx={{ fontWeight: 'bold' }}>
                          {product.current_stock} {product.unit_of_measure}
                        </Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Opening Stock</Typography>
                        <Typography variant="body2">{product.opening_stock} {product.unit_of_measure}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Reorder Threshold</Typography>
                        <Typography variant="body2" color="warning.main" sx={{ fontWeight: 'medium' }}>
                          {product.reorder_level} {product.unit_of_measure}
                        </Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Minimum Limit</Typography>
                        <Typography variant="body2">{product.minimum_stock}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Maximum Limit</Typography>
                        <Typography variant="body2">{product.maximum_stock}</Typography>
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              )}

              {/* Storage Locations (Product only) */}
              {product.product_type === 'Product' && (
                <Grid size={{ xs: 12 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }} gutterBottom color="primary">
                      Storage Location
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Warehouse Name</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'medium' }}>{product.warehouse_name || 'N/A'}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Rack Number</Typography>
                        <Typography variant="body2">{product.rack_number || 'N/A'}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">Shelf Number</Typography>
                        <Typography variant="body2">{product.shelf_number || 'N/A'}</Typography>
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              )}

              {/* Preferred Vendor & Auditing */}
              <Grid size={{ xs: 12 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }} gutterBottom color="primary">
                    Supply & Logistics
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12 }}>
                      <Typography variant="caption" color="text.secondary">Preferred Supplier</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'medium' }}>{getPreferredVendorName()}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Created At</Typography>
                      <Typography variant="body2">
                        {new Date(product.created_at).toLocaleString('en-IN')}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Last Updated At</Typography>
                      <Typography variant="body2">
                        {new Date(product.updated_at).toLocaleString('en-IN')}
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
            </Grid>
          )}

          {/* Stock History Tab */}
          {activeTab === 1 && product.product_type === 'Product' && (
            <Box>
              {isLoadingHistory ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress size={32} />
                </Box>
              ) : !historyData || historyData.items.length === 0 ? (
                <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
                  No stock history logged for this item.
                </Typography>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '12px' }}>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: 'action.hover' }}>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell>Transaction</TableCell>
                        <TableCell align="right">Change</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {historyData.items.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell sx={{ fontSize: '12px' }}>
                            {new Date(entry.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 'medium', fontSize: '12px' }}>
                              {entry.transaction_type.replace(/_/g, ' ')}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '10px' }}>
                              Ref: {entry.reference_type.replace(/_/g, ' ')}
                            </Typography>
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{
                              fontWeight: 'bold',
                              fontSize: '12px',
                              color: entry.quantity_change > 0 ? 'success.main' : 'error.main',
                            }}
                          >
                            {entry.quantity_change > 0 ? '+' : ''}
                            {entry.quantity_change}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Drawer>
  );
};

// Simple Fallback Icon Component since lucide icon "FileText" is referenced
const FileTextIcon = ({ size }: { size: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <line x1="10" y1="9" x2="8" y2="9" />
  </svg>
);
