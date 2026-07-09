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
  TablePagination,
  LinearProgress,
  Card,
  CardContent,
} from '@mui/material';
import {
  UserPlus,
  Search,
  Trash2,
  Users,
  Eye,
  Edit2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../components/Feedback';
import { useAuth } from '../hooks/useAuth';
import { useUsers, useDeleteUser, useUpdateUser } from '../hooks/useUsers';
import { InputField } from '../components/Input';
import { PremiumCard, EmptyState } from '../components/Display';
import { Dialog as ConfirmationDialog } from '../components/Feedback';
import { PrimaryButton } from '../components/Button';
import { UserDrawer } from '../components/UserDrawer';
import { UserEditDialog } from '../components/UserEditDialog';
import type { User } from '../types/auth';

export const UserManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { showSuccess, showError } = useSnackbar();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('full_name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Delete State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  // View State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewUser, setViewUser] = useState<User | null>(null);

  // Edit State
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  // Fetch users
  const { data, isLoading, refetch } = useUsers({
    page: page + 1,
    page_size: pageSize,
    search: deferredSearch,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  const deleteMutation = useDeleteUser();
  const updateMutation = useUpdateUser();

  const handleUpdateUser = async (updatedData: Partial<User> & { password?: string }) => {
    if (!userToEdit) return;
    try {
      await updateMutation.mutateAsync({
        id: userToEdit.id,
        data: updatedData,
      });
      showSuccess(`User "${userToEdit.full_name}" details updated successfully!`);
      setEditDialogOpen(false);
      setUserToEdit(null);
      refetch();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to update user.');
    }
  };

  const handleOpenDelete = (user: User) => {
    if (user.id === currentUser?.id) {
      showError('You cannot delete your own administrator account.');
      return;
    }
    setUserToDelete(user);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete) return;
    try {
      await deleteMutation.mutateAsync(userToDelete.id);
      showSuccess(`User "${userToDelete.full_name}" deleted successfully!`);
      setDeleteConfirmOpen(false);
      refetch();
    } catch (err: any) {
      showError(err.response?.data?.detail || 'Failed to delete user.');
    }
  };

  const getRoleChipColor = (role: string) => {
    switch (role) {
      case 'ADMIN':
        return 'error';
      case 'MANAGER':
        return 'secondary';
      case 'ACCOUNTANT':
        return 'info';
      case 'STAFF':
      default:
        return 'default';
    }
  };

  return (
    <Box sx={{ width: '100%', p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Users size={28} color="#2563EB" />
            User Management
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
            Authorize staff members and assign console permissions.
          </Typography>
        </Box>
        <PrimaryButton
          startIcon={<UserPlus size={20} />}
          onClick={() => navigate('/users/register')}
        >
          Register Staff
        </PrimaryButton>
      </Box>

      {/* Filters Section */}
      <Card sx={{ mb: 3, borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: '20px !important' }}>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <InputField
                label="Search"
                placeholder="Search by Name or Email..."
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
            <Grid size={{ xs: 12, sm: 3 }}>
              <InputField
                select
                label="Sort By"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <MenuItem value="full_name">Full Name</MenuItem>
                <MenuItem value="email">Email</MenuItem>
                <MenuItem value="role">Role</MenuItem>
                <MenuItem value="created_at">Created Date</MenuItem>
              </InputField>
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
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
            title="No Users Found"
            description="Register staff members to grant them access to the dashboard."
            icon={<Users size={48} />}
          />
        ) : (
          <>
            <TableContainer sx={{ borderRadius: '12px', overflow: 'hidden' }}>
              <Table sx={{ minWidth: 650 }}>
                <TableHead sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1E293B' : '#F8FAFC' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((userItem) => (
                    <TableRow key={userItem.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {userItem.full_name} {userItem.id === currentUser?.id && '(You)'}
                      </TableCell>
                      <TableCell>{userItem.email}</TableCell>
                      <TableCell>
                        <Chip
                          label={userItem.role}
                          size="small"
                          color={getRoleChipColor(userItem.role)}
                          sx={{ fontWeight: 750, borderRadius: '8px' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={userItem.status}
                          size="small"
                          color={userItem.status === 'ACTIVE' ? 'success' : 'default'}
                          sx={{ fontWeight: 750, borderRadius: '8px' }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Tooltip title="View User">
                            <IconButton
                              size="small"
                              onClick={() => {
                                setViewUser(userItem);
                                setDrawerOpen(true);
                              }}
                            >
                              <Eye size={18} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Edit User">
                            <IconButton
                              size="small"
                              onClick={() => {
                                setUserToEdit(userItem);
                                setEditDialogOpen(true);
                              }}
                            >
                              <Edit2 size={18} />
                            </IconButton>
                          </Tooltip>
                          {userItem.id !== currentUser?.id && (
                            <Tooltip title="Delete User">
                              <IconButton
                                size="small"
                                onClick={() => handleOpenDelete(userItem)}
                                color="error"
                              >
                                <Trash2 size={18} />
                              </IconButton>
                            </Tooltip>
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

      {/* Delete Confirmation */}
      {deleteConfirmOpen && userToDelete && (
        <ConfirmationDialog
          open={deleteConfirmOpen}
          title="Delete User Account?"
          description={`Are you sure you want to permanently delete user "${userToDelete.full_name}"? This action cannot be undone.`}
          confirmText="Delete"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteConfirmOpen(false)}
          loading={deleteMutation.isPending}
        />
      )}

      {/* View User Drawer */}
      <UserDrawer
        user={viewUser}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setViewUser(null);
        }}
      />

      {/* Edit User Dialog */}
      <UserEditDialog
        user={userToEdit}
        open={editDialogOpen}
        onClose={() => {
          setEditDialogOpen(false);
          setUserToEdit(null);
        }}
        onSave={handleUpdateUser}
        loading={updateMutation.isPending}
      />
    </Box>
  );
};
