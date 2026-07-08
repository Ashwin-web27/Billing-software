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
  AlertCircle,
  IndianRupee,
} from 'lucide-react';
import { useSnackbar as useFeedbackSnackbar } from '../components/Feedback';
import {
  useCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
} from '../hooks/useCustomers';
import { CustomerForm, INDIAN_STATES } from '../components/CustomerForm';
import { CustomerDrawer } from '../components/CustomerDrawer';
import { PremiumCard, EmptyState } from '../components/Display';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import type { Customer } from '../types/customer';
import type { CustomerFormValues } from '../utils/customer.validation';

export const CustomersPage: React.FC = () => {
  const { showSuccess, showError } = useFeedbackSnackbar();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [sortBy, setSortBy] = useState('alphabetical');

  // Modal & Drawer State
  const [formOpen, setFormOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  // Fetch hook
  const { data, isLoading, isFetching, refetch } = useCustomers({
    page,
    page_size: pageSize,
    search: deferredSearch,
    status: statusFilter || undefined,
    customer_type: typeFilter || undefined,
    customer_category: categoryFilter || undefined,
    billing_state: stateFilter || undefined,
    sort_by: sortBy,
  });

  // Mutations
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();
  const deleteMutation = useDeleteCustomer();

  const handleCreateOrUpdate = async (values: CustomerFormValues) => {
    try {
      if (selectedCustomer) {
        await updateMutation.mutateAsync({
          id: selectedCustomer.id,
          data: values,
        });
        showSuccess('Customer details updated successfully!');
      } else {
        await createMutation.mutateAsync(values as any);
        showSuccess('New Customer registered successfully!');
      }
      setFormOpen(false);
      setSelectedCustomer(null);
    } catch (err: any) {
      showError(err.response?.data?.detail || 'An error occurred while saving.');
    }
  };

  const handleDelete = async () => {
    if (!customerToDelete) return;
    try {
      const response = await deleteMutation.mutateAsync(customerToDelete.id);
      if (response.status === 'INACTIVE') {
        showSuccess('Customer has linked invoices. Account marked INACTIVE.');
      } else {
        showSuccess('Customer account deleted successfully.');
      }
      setDeleteConfirmOpen(false);
      setCustomerToDelete(null);
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to delete customer.');
    }
  };

  const handleExportCSV = () => {
    if (!data?.items || data.items.length === 0) {
      showError('No customer data to export.');
      return;
    }
    const headers = [
      'Customer Code',
      'Name',
      'Business Name',
      'GSTIN',
      'Phone',
      'Email',
      'State',
      'Outstanding Balance',
      'Status',
    ];
    const rows = data.items.map((c) => [
      c.customer_code,
      c.customer_name,
      c.business_name || '',
      c.gstin || '',
      c.phone || '',
      c.email || '',
      c.billing_state,
      c.outstanding_balance,
      c.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${val}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `customers_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('Customer report exported.');
  };

  // Derive metrics if list is loaded
  const totalCount = data?.total || 0;
  const activeCount = data?.items?.filter((c) => c.status === 'ACTIVE').length || 0;
  const inactiveCount = totalCount - activeCount;
  const totalOutstanding =
    data?.items?.reduce((sum, c) => sum + Number(c.outstanding_balance), 0) || 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Top Banner Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Customers Directory
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Manage SME client directories, credit periods, outstanding balances, and GST validation details.
          </Typography>
        </Box>
        <Tooltip title="Register a new customer account">
          <IconButton
            color="primary"
            onClick={() => {
              setSelectedCustomer(null);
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
                Total Customers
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
                Active Accounts
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {activeCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'action.disabledBackground', color: 'text.secondary', p: 1 }}><AlertCircle size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Inactive Accounts
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                {inactiveCount}
              </Typography>
            </Box>
          </PremiumCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <PremiumCard hoverEffect sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'warning.light', color: 'warning.dark', p: 1 }}><IndianRupee size={22} /></Avatar>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                Outstanding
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
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, flexGrow: 1, maxWidth: { xs: '100%', md: '80%' } }}>
            <TextField
              placeholder="Search by name, GSTIN, phone, code..."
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
              sx={{ minWidth: 120 }}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="Business">Business</MenuItem>
              <MenuItem value="Individual">Individual</MenuItem>
            </TextField>
            <TextField
              select
              label="Category"
              size="small"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              sx={{ minWidth: 120 }}
            >
              <MenuItem value="">All Categories</MenuItem>
              <MenuItem value="B2B">B2B</MenuItem>
              <MenuItem value="B2C">B2C</MenuItem>
              <MenuItem value="Export">Export</MenuItem>
              <MenuItem value="SEZ">SEZ</MenuItem>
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

      {/* Main Customers Data Table */}
      {isLoading ? (
        <Box sx={{ width: '100%' }}>
          <LinearProgress />
        </Box>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="Build your directory of SME buyers. Click Add Customer to get started."
          actionText="Add Customer"
          onAction={() => {
            setSelectedCustomer(null);
            setFormOpen(true);
          }}
          icon={<Users size={48} />}
        />
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '16px', overflow: 'hidden' }}>
          <Table sx={{ minWidth: 800 }} aria-label="Customers list table">
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 800 }}>Customer</TableCell>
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
                <TableRow key={row.id} hover sx={{ '&:last-child cell': { border: 0 } }}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36, fontSize: '0.9rem', fontWeight: 700 }}>
                        {row.customer_name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.9rem' }}>
                          {row.customer_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {row.customer_code}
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
                  <TableCell sx={{ fontSize: '0.875rem' }}>{row.billing_state}</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>{row.credit_days} Days</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', fontWeight: 700, color: Number(row.outstanding_balance) > 0 ? 'error.main' : 'text.primary' }}>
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
                      <Tooltip title="View customer profile">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setViewCustomer(row);
                            setDrawerOpen(true);
                          }}
                        >
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit customer details">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setSelectedCustomer(row);
                            setFormOpen(true);
                          }}
                        >
                          <Edit2 size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete customer account">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => {
                            setCustomerToDelete(row);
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
      <CustomerDrawer
        open={drawerOpen}
        customer={viewCustomer}
        onClose={() => {
          setViewCustomer(null);
          setDrawerOpen(false);
        }}
      />

      {/* Register/Edit customer Responsive Modal */}
      <MuiDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setSelectedCustomer(null);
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
          {selectedCustomer ? `Edit details for ${selectedCustomer.customer_name}` : 'Register a New Customer Account'}
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          <CustomerForm
            customer={selectedCustomer}
            onCancel={() => {
              setFormOpen(false);
              setSelectedCustomer(null);
            }}
            onSave={handleCreateOrUpdate}
            loading={createMutation.isPending || updateMutation.isPending}
          />
        </DialogContent>
      </MuiDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        title="Confirm Customer Deletion"
        description={`Are you sure you want to delete ${customerToDelete?.customer_name}? If this customer has existing invoices, they will be soft-deleted and marked as INACTIVE instead of permanently removed.`}
        confirmText="Confirm Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setCustomerToDelete(null);
        }}
        loading={deleteMutation.isPending}
      />
    </Box>
  );
};
