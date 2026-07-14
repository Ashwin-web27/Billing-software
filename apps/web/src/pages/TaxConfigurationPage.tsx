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
  IconButton,
  Tooltip,
  MenuItem,
  InputAdornment,
  Grid,
  Chip,
  Dialog as MuiDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TablePagination,
  LinearProgress,
  Card,
  CardContent,
} from '@mui/material';
import {
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  Percent,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import {
  useTaxes,
  useCreateTax,
  useUpdateTax,
  useDeleteTax,
} from '../hooks/useTaxes';
import { TaxDialog } from '../components/TaxDialog';
import { PremiumCard, EmptyState } from '../components/Display';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { PrimaryButton } from '../components/Button';
import { InputField } from '../components/Input';
import type { TaxConfiguration } from '../types/tax';

export const TaxConfigurationPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';

  // Filters State
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [defaultFilter, setDefaultFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('display_order');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Modals & Dialogs State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTax, setSelectedTax] = useState<TaxConfiguration | null>(null);
  const [isViewOnly, setIsViewOnly] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [taxToDelete, setTaxToDelete] = useState<TaxConfiguration | null>(null);

  // Fetch taxes
  const { data, isLoading, refetch } = useTaxes({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch,
    status: statusFilter === 'Active' || statusFilter === 'Inactive' ? statusFilter : undefined,
    is_default: defaultFilter === 'Yes' ? true : defaultFilter === 'No' ? false : undefined,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  const createMutation = useCreateTax();
  const updateMutation = useUpdateTax();
  const deleteMutation = useDeleteTax();

  const handleOpenAddDialog = () => {
    setSelectedTax(null);
    setIsViewOnly(false);
    setDialogOpen(true);
  };

  const handleOpenEditDialog = (tax: TaxConfiguration) => {
    setSelectedTax(tax);
    setIsViewOnly(false);
    setDialogOpen(true);
  };

  const handleOpenViewDialog = (tax: TaxConfiguration) => {
    setSelectedTax(tax);
    setIsViewOnly(true);
    setDialogOpen(true);
  };

  const handleOpenDeleteConfirm = (tax: TaxConfiguration) => {
    setTaxToDelete(tax);
    setDeleteConfirmOpen(true);
  };

  const handleSaveTax = async (values: any) => {
    try {
      if (selectedTax) {
        // Edit mode
        await updateMutation.mutateAsync({
          id: selectedTax.id,
          data: values,
        });
        showSuccess('Tax configuration updated successfully!');
      } else {
        // Create mode
        await createMutation.mutateAsync(values);
        showSuccess('Tax configuration created successfully!');
      }
      setDialogOpen(false);
      refetch();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to save tax configuration.');
    }
  };

  const handleDeleteTax = async () => {
    if (!taxToDelete) return;
    try {
      await deleteMutation.mutateAsync(taxToDelete.id);
      showSuccess('Tax configuration deleted successfully!');
      setDeleteConfirmOpen(false);
      refetch();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to delete tax configuration.');
    }
  };

  const handleToggleStatus = async (tax: TaxConfiguration) => {
    const newStatus = tax.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await updateMutation.mutateAsync({
        id: tax.id,
        data: { status: newStatus },
      });
      showSuccess(`Tax configuration status changed to ${newStatus} successfully!`);
      refetch();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to update status.');
    }
  };

  return (
    <Box sx={{ width: '100%', p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Percent size={28} color="#2563EB" />
            Tax Configuration
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
            Manage GST rates without changing application code.
          </Typography>
        </Box>
        {isAdmin && (
          <PrimaryButton startIcon={<Plus size={20} />} onClick={handleOpenAddDialog}>
            Add Tax
          </PrimaryButton>
        )}
      </Box>

      {/* Filters Section */}
      <Card sx={{ mb: 3, borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: '20px !important' }}>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <InputField
                label="Search"
                placeholder="Search by Name or Percentage..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search size={18} color="#94A3B8" />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <InputField
                select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="Active">Active Only</MenuItem>
                <MenuItem value="Inactive">Inactive Only</MenuItem>
              </InputField>
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <InputField
                select
                label="Default Tax"
                value={defaultFilter}
                onChange={(e) => setDefaultFilter(e.target.value)}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="Yes">Default Only</MenuItem>
                <MenuItem value="No">Non-Default Only</MenuItem>
              </InputField>
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <InputField
                select
                label="Sort By"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <MenuItem value="tax_name">Tax Name</MenuItem>
                <MenuItem value="tax_percentage">Percentage</MenuItem>
                <MenuItem value="display_order">Display Order</MenuItem>
                <MenuItem value="created_at">Created Date</MenuItem>
              </InputField>
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <InputField
                select
                label="Direction"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
              >
                <MenuItem value="asc">Ascending</MenuItem>
                <MenuItem value="desc">Descending</MenuItem>
              </InputField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Main Table */}
      <PremiumCard>
        {isLoading ? (
          <Box sx={{ width: '100%', p: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <LinearProgress />
          </Box>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="No Tax Configurations Found"
            description="Add tax configurations to specify GST rates for products and invoices dynamically."
            icon={<Percent size={48} />}
          />
        ) : (
          <>
            <TableContainer sx={{ borderRadius: '12px', overflow: 'hidden' }}>
              <Table sx={{ minWidth: 650 }}>
                <TableHead sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1E293B' : '#F8FAFC' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Tax Name</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Tax Type</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Percentage</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Display Order</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Default</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Created Date</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((tax) => (
                    <TableRow key={tax.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{tax.tax_name}</TableCell>
                      <TableCell>{tax.tax_type}</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>{Number(tax.tax_percentage)}%</TableCell>
                      <TableCell>{tax.display_order}</TableCell>
                      <TableCell>
                        <Chip
                          label={tax.status}
                          size="small"
                          color={tax.status === 'Active' ? 'success' : 'default'}
                          sx={{ fontWeight: 600, borderRadius: '8px' }}
                        />
                      </TableCell>
                      <TableCell>
                        {tax.is_default ? (
                          <Chip
                            label="Default"
                            size="small"
                            color="primary"
                            sx={{ fontWeight: 600, borderRadius: '8px' }}
                          />
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>{new Date(tax.created_at).toLocaleDateString()}</TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Tooltip title="View Details">
                            <IconButton size="small" onClick={() => handleOpenViewDialog(tax)} color="info">
                              <Eye size={18} />
                            </IconButton>
                          </Tooltip>

                          {isAdmin && (
                            <>
                              <Tooltip title="Edit">
                                <IconButton size="small" onClick={() => handleOpenEditDialog(tax)} color="primary">
                                  <Edit2 size={18} />
                                </IconButton>
                              </Tooltip>
                              
                              <Tooltip title={tax.status === 'Active' ? 'Deactivate' : 'Activate'}>
                                <IconButton
                                  size="small"
                                  onClick={() => handleToggleStatus(tax)}
                                  color={tax.status === 'Active' ? 'warning' : 'success'}
                                >
                                  {tax.status === 'Active' ? <XCircle size={18} /> : <CheckCircle size={18} />}
                                </IconButton>
                              </Tooltip>

                              <Tooltip title="Delete">
                                <IconButton size="small" onClick={() => handleOpenDeleteConfirm(tax)} color="error">
                                  <Trash2 size={18} />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={data.total}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={pageSize}
              onRowsPerPageChange={(e) => {
                setPageSize(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </>
        )}
      </PremiumCard>

      {/* Tax configuration Add/Edit Modal */}
      {dialogOpen && !isViewOnly && (
        <TaxDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onSave={handleSaveTax}
          tax={selectedTax}
          isLoading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {/* View Only dialog */}
      {dialogOpen && isViewOnly && selectedTax && (
        <MuiDialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>Tax Configuration Details</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">TAX NAME</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedTax.tax_name}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">TAX TYPE</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedTax.tax_type}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">PERCENTAGE</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{Number(selectedTax.tax_percentage)}%</Typography>
              </Grid>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">DISPLAY ORDER</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedTax.display_order}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">STATUS</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedTax.status}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">DEFAULT TAX</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{selectedTax.is_default ? 'Yes' : 'No'}</Typography>
              </Grid>
              <Grid size={12}>
                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">DESCRIPTION</Typography>
                <Typography variant="body1">{selectedTax.description || 'No description provided.'}</Typography>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setDialogOpen(false)}>Close</Button>
          </DialogActions>
        </MuiDialog>
      )}

      {/* Delete Confirmation */}
      {deleteConfirmOpen && taxToDelete && (
        <ConfirmationDialog
          open={deleteConfirmOpen}
          title="Delete Tax Configuration?"
          description={`Are you sure you want to permanently delete "${taxToDelete.tax_name}"? This action cannot be undone.`}
          confirmText="Delete"
          onConfirm={handleDeleteTax}
          onCancel={() => setDeleteConfirmOpen(false)}
          loading={deleteMutation.isPending}
        />
      )}
    </Box>
  );
};
