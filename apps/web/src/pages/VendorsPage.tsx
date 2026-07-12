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
  Avatar,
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
  Users,
  CheckCircle,
  IndianRupee,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useVendors,
  useCreateVendor,
  useUpdateVendor,
  useDeleteVendor,
} from '../hooks/useVendors';
import { VendorForm } from '../components/VendorForm';
import { VendorDrawer } from '../components/VendorDrawer';
import { INDIAN_STATES } from '../components/CustomerForm';
import { PremiumCard, EmptyState } from '../components/Display';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import type { Vendor } from '../types/vendor';
import type { VendorFormValues } from '../utils/vendor.validation';

export const VendorsPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [preferredFilter, setPreferredFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [sortBy, setSortBy] = useState('alphabetical');

  // Modal & Drawer State
  const [formOpen, setFormOpen] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewVendor, setViewVendor] = useState<Vendor | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [vendorToDelete, setVendorToDelete] = useState<Vendor | null>(null);

  // Fetch hook
  const { data, isLoading, isFetching, refetch } = useVendors({
    page,
    page_size: pageSize,
    search: deferredSearch,
    status: statusFilter || undefined,
    vendor_type: typeFilter || undefined,
    preferred_vendor: preferredFilter === 'true' ? true : preferredFilter === 'false' ? false : undefined,
    state: stateFilter || undefined,
    sort_by: sortBy,
  });

  // Mutations
  const createMutation = useCreateVendor();
  const updateMutation = useUpdateVendor();
  const deleteMutation = useDeleteVendor();

  const handleCreateOrUpdate = async (values: VendorFormValues) => {
    try {
      if (selectedVendor) {
        await updateMutation.mutateAsync({
          id: selectedVendor.id,
          data: values,
        });
        showSuccess('Vendor details updated successfully!');
      } else {
        await createMutation.mutateAsync(values as any);
        showSuccess('New Vendor registered successfully!');
      }
      setFormOpen(false);
      setSelectedVendor(null);
    } catch (err: any) {
      showError(err.response?.data?.detail || 'An error occurred while saving.');
    }
  };

  const handleDelete = async () => {
    if (!vendorToDelete) return;
    try {
      const response = await deleteMutation.mutateAsync(vendorToDelete.id);
      if (response.status === 'INACTIVE') {
        showSuccess('Vendor has linked purchases/expenses. Account marked INACTIVE.');
      } else {
        showSuccess('Vendor account deleted successfully.');
      }
      setDeleteConfirmOpen(false);
      setVendorToDelete(null);
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to delete vendor.');
    }
  };

  const handleExportCSV = () => {
    if (!data?.items || data.items.length === 0) {
      showError('No vendor data to export.');
      return;
    }
    const headers = [
      'Vendor Code',
      'Name',
      'Business Name',
      'GSTIN',
      'Phone',
      'Email',
      'State',
      'Outstanding Balance',
      'Preferred',
      'Status',
    ];
    const rows = data.items.map((v) => [
      v.vendor_code,
      v.vendor_name,
      v.business_name || '',
      v.gstin || '',
      v.phone || '',
      v.email || '',
      v.state,
      v.outstanding_balance,
      v.preferred_vendor ? 'Yes' : 'No',
      v.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${val}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `vendors_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('Vendor report exported.');
  };

  // Derive metrics if list is loaded
  const totalCount = data?.total || 0;
  const activeCount = data?.items?.filter((v) => v.status === 'ACTIVE').length || 0;
  const preferredCount = data?.items?.filter((v) => v.preferred_vendor).length || 0;
  const totalOutstanding =
    data?.items?.reduce((sum, v) => sum + Number(v.outstanding_balance), 0) || 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Top Banner Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Vendors & Suppliers
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Manage supplier credentials, MSME registry, payment terms, and track account outstanding balances.
          </Typography>
        </Box>
        <Tooltip title="Register a new vendor profile">
          <IconButton
            color="primary"
            onClick={() => {
              setSelectedVendor(null);
              setFormOpen(true);
            }}
            sx={{
              bgcolor: 'primary.main',
              color: '#FFFFFF',
              borderRadius: '12px',
              p: 1.5,
              '&:hover': { bgcolor: 'primary.dark' },
            }}
          >
            <Plus size={20} />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Metrics Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.light', p: 1 }}><Users size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Vendors
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {totalCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.light', color: 'success.dark', p: 1 }}><CheckCircle size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Active Profiles
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {activeCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'info.light', color: 'info.dark', p: 1 }}><CheckCircle size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Preferred Vendors
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {preferredCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'warning.light', color: 'warning.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Total Outstanding
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                ₹{totalOutstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
      </Grid>

      {/* Filter / Search Toolbar */}
      <PremiumCard sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, flexGrow: 1, maxWidth: { xs: '100%', md: '85%' } }}>
            <TextField
              placeholder="Search code, name, GSTIN, phone..."
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 260, borderRadius: '12px' }}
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
              label="Status"
              size="small"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              sx={{ minWidth: 120 }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="ACTIVE">ACTIVE</MenuItem>
              <MenuItem value="INACTIVE">INACTIVE</MenuItem>
            </TextField>
            <TextField
              select
              label="Type"
              size="small"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="Manufacturer">Manufacturer</MenuItem>
              <MenuItem value="Distributor">Distributor</MenuItem>
              <MenuItem value="Wholesaler">Wholesaler</MenuItem>
              <MenuItem value="Retailer">Retailer</MenuItem>
              <MenuItem value="Service Provider">Service Provider</MenuItem>
              <MenuItem value="Individual">Individual</MenuItem>
            </TextField>
            <TextField
              select
              label="Preferred"
              size="small"
              value={preferredFilter}
              onChange={(e) => {
                setPreferredFilter(e.target.value);
                setPage(1);
              }}
              sx={{ minWidth: 120 }}
            >
              <MenuItem value="">All Vendors</MenuItem>
              <MenuItem value="true">Preferred Only</MenuItem>
              <MenuItem value="false">Regular Only</MenuItem>
            </TextField>
            <TextField
              select
              label="State"
              size="small"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All States</MenuItem>
              {INDIAN_STATES.map((state) => (
                <MenuItem key={state} value={state}>
                  {state}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Sort By"
              size="small"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="alphabetical">Alphabetical</MenuItem>
              <MenuItem value="newest">Newest Added</MenuItem>
              <MenuItem value="oldest">Oldest Added</MenuItem>
            </TextField>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Reload directory">
              <IconButton onClick={() => refetch()} sx={{ border: '1px solid', borderColor: 'divider' }}>
                <RotateCw size={18} className={isFetching ? 'animate-spin' : ''} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Export current list to CSV file">
              <IconButton onClick={handleExportCSV} sx={{ border: '1px solid', borderColor: 'divider' }}>
                <Download size={18} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </PremiumCard>

      {/* Main Vendors Data Table */}
      {isLoading ? (
        <Box sx={{ width: '100%' }}>
          <LinearProgress />
        </Box>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No vendors found"
          description="Build your directory of suppliers. Click Add Vendor to get started."
          actionText="Add Vendor"
          onAction={() => {
            setSelectedVendor(null);
            setFormOpen(true);
          }}
          icon={<Users size={48} />}
        />
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '16px', overflow: 'hidden' }}>
          <Table sx={{ minWidth: 800 }} aria-label="Vendors list table">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 800 }}>Vendor</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Business Name</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>GSTIN</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Phone</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>State</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Credit Days</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Outstanding</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Created Date</TableCell>
                <TableCell sx={{ fontWeight: 800 }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36, fontSize: '0.9rem', fontWeight: 700 }}>
                        {row.vendor_name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.9rem' }}>
                            {row.vendor_name}
                          </Typography>
                          {row.preferred_vendor && (
                            <Chip
                              label="Pref"
                              size="small"
                              sx={{
                                height: 16,
                                fontSize: '0.625rem',
                                bgcolor: 'rgba(16, 185, 129, 0.1)',
                                color: '#10B981',
                                fontWeight: 800,
                              }}
                            />
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {row.vendor_code}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                    {row.business_name || '-'}
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'text.secondary' }}>
                    {row.gstin || 'Unregistered'}
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>{row.phone || '-'}</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>{row.state}</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>{row.credit_days} Days</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                    ₹{Number(row.outstanding_balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={row.status}
                      size="small"
                      color={row.status === 'ACTIVE' ? 'success' : 'default'}
                      sx={{ fontWeight: 700, borderRadius: '8px' }}
                    />
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>
                    {new Date(row.created_at).toLocaleDateString('en-IN')}
                  </TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                      <Tooltip title="View vendor profile">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setViewVendor(row);
                            setDrawerOpen(true);
                          }}
                        >
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit vendor details">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setSelectedVendor(row);
                            setFormOpen(true);
                          }}
                        >
                          <Edit2 size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete vendor profile">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => {
                            setVendorToDelete(row);
                            setDeleteConfirmOpen(true);
                          }}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination Footer */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              Page {data.page} of {data.total_pages} ({data.total} records total)
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                select
                label="Per Page"
                size="small"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                sx={{ width: 100 }}
              >
                <MenuItem value={10}>10 records</MenuItem>
                <MenuItem value={25}>25 records</MenuItem>
                <MenuItem value={50}>50 records</MenuItem>
                <MenuItem value={100}>100 records</MenuItem>
              </TextField>
              <Tooltip title="Previous Page">
                <IconButton disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                  &lt;
                </IconButton>
              </Tooltip>
              <Tooltip title="Next Page">
                <IconButton disabled={page === data.total_pages} onClick={() => setPage(p => Math.min(data.total_pages, p + 1))}>
                  &gt;
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </TableContainer>
      )}

      {/* Details Side Drawer */}
      <VendorDrawer
        open={drawerOpen}
        vendor={viewVendor}
        onClose={() => {
          setViewVendor(null);
          setDrawerOpen(false);
        }}
      />

      {/* Register/Edit vendor Responsive Modal */}
      <MuiDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelectedVendor(null);
        }}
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
        <DialogTitle sx={{ fontWeight: 800, fontSize: '1.25rem', pt: 3, px: 3 }}>
          {selectedVendor ? `Edit details for ${selectedVendor.vendor_name}` : 'Register a New Vendor Profile'}
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          <VendorForm
            vendor={selectedVendor}
            onCancel={() => {
              setFormOpen(false);
              setSelectedVendor(null);
            }}
            onSave={handleCreateOrUpdate}
            loading={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </MuiDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Confirm Vendor Deletion"
        description={`Are you sure you want to delete ${vendorToDelete?.vendor_name}? If this vendor has existing transactions (Purchase Orders or Expenses), they will be soft-deleted and marked as INACTIVE instead of permanently removed.`}
        confirmText="Confirm Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setVendorToDelete(null);
        }}
        loading={deleteMutation.isPending}
      />
    </Box>
  );
};
