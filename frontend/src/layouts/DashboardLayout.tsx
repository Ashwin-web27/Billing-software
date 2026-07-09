import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Avatar,
  Menu,
  MenuItem,
  Chip,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Menu as MenuIcon,
  LayoutDashboard,
  Package as ProductIcon,
  Users as CustomersIcon,
  Truck as VendorsIcon,
  Building as CompanyIcon,
  FileBarChart2 as ReportsIcon,
  Users2 as UserManagementIcon,
  UserPlus as AddStaffIcon,
  LogOut,
  Moon,
  Sun,
  KeyRound,
  Percent,
  FileText as QuotationsIcon,
  Receipt as InvoicesIcon,
  ShoppingBag as PoIcon,
  CreditCard as PaymentsIcon,
  TrendingDown as ExpensesIcon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAppTheme } from '../hooks/useAppTheme';

const DRAWER_WIDTH = 260;

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, company, role, logout } = useAuth();
  const { mode, toggleTheme } = useAppTheme();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  
  const navigate = useNavigate();
  const location = useLocation();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogoutClick = async () => {
    handleProfileMenuClose();
    await logout();
    navigate('/login');
  };

  const handlePasswordChangeClick = () => {
    handleProfileMenuClose();
    navigate('/change-password');
  };

  // Check if role has access to specific route
  const hasAccess = (itemRoleRestricted: boolean) => {
    if (!itemRoleRestricted) return true;
    return role === 'ADMIN'; // Restrict users / company settings to ADMIN only
  };

  const menuItems = [
    { text: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/dashboard', adminOnly: false },
    { text: 'Products', icon: <ProductIcon size={20} />, path: '/products', adminOnly: false },
    { text: 'Customers', icon: <CustomersIcon size={20} />, path: '/customers', adminOnly: false },
    { text: 'Vendors', icon: <VendorsIcon size={20} />, path: '/vendors', adminOnly: false },
    { text: 'Quotations', icon: <QuotationsIcon size={20} />, path: '/quotations', adminOnly: false },
    { text: 'Invoices', icon: <InvoicesIcon size={20} />, path: '/invoices', adminOnly: false },
    { text: 'Purchase Orders', icon: <PoIcon size={20} />, path: '/purchase-orders', adminOnly: false },
    { text: 'Payments', icon: <PaymentsIcon size={20} />, path: '/payments', adminOnly: false },
    { text: 'Expenses', icon: <ExpensesIcon size={20} />, path: '/expenses', adminOnly: false },
    { text: 'Reports', icon: <ReportsIcon size={20} />, path: '/reports', adminOnly: false },
    { text: 'Company Settings', icon: <CompanyIcon size={20} />, path: '/company', adminOnly: true },
    { text: 'Tax Configuration', icon: <Percent size={20} />, path: '/taxes', adminOnly: false },
    { text: 'User Management', icon: <UserManagementIcon size={20} />, path: '/users', adminOnly: true },
    { text: 'Register Staff', icon: <AddStaffIcon size={20} />, path: '/users/register', adminOnly: true },
  ];

  const getRoleColor = (userRole: string | null) => {
    switch (userRole) {
      case 'ADMIN':
        return 'primary';
      case 'MANAGER':
        return 'secondary';
      case 'ACCOUNTANT':
        return 'info';
      case 'STAFF':
      default:
        return 'default';
    }
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Brand logo header */}
      <Toolbar sx={{ px: 3, display: 'flex', gap: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: '8px',
            background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF',
          }}
        >
          <ProductIcon size={18} strokeWidth={2.5} />
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 850, letterSpacing: '-0.02em', color: 'text.primary' }}>
          Billing Manager
        </Typography>
      </Toolbar>
      
      {/* Navigation list */}
      <List sx={{ px: 2, py: 3, flexGrow: 1 }}>
        {menuItems
          .filter((item) => hasAccess(item.adminOnly))
          .map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <ListItem key={item.text} disablePadding sx={{ mb: 0.75 }}>
                <ListItemButton
                  component={Link}
                  to={item.path}
                  onClick={isMobile ? handleDrawerToggle : undefined}
                  sx={{
                    borderRadius: '12px',
                    py: 1.25,
                    px: 2,
                    backgroundColor: isActive ? 'primary.main' : 'transparent',
                    color: isActive ? 'primary.contrastText' : 'text.secondary',
                    '&:hover': {
                      backgroundColor: isActive ? 'primary.main' : 'action.hover',
                      color: isActive ? 'primary.contrastText' : 'text.primary',
                    },
                    transition: 'all 0.15s ease-in-out',
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 36,
                      color: 'inherit',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Typography sx={{ fontSize: '0.875rem', fontWeight: isActive ? 700 : 600 }}>
                        {item.text}
                      </Typography>
                    }
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
      </List>

      <Divider />

      {/* Organization info panel */}
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar
          sx={{
            bgcolor: 'secondary.main',
            width: 36,
            height: 36,
            fontSize: '0.9rem',
            fontWeight: 700,
          }}
        >
          {company?.company_name?.charAt(0).toUpperCase() || 'O'}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
            {company?.company_name || 'Organization'}
          </Typography>
          <Typography variant="caption" noWrap sx={{ color: 'text.secondary', display: 'block' }}>
            {company?.gstin || 'No GSTIN'}
          </Typography>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: 'background.default' }}>
      {/* Top Application Bar */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          borderBottom: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          color: 'text.primary',
        }}
      >
        <Toolbar sx={{ px: { xs: 2, md: 3 }, justifyContent: 'space-between' }}>
          {/* Mobile drawer toggle */}
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon size={20} />
          </IconButton>

          {/* Page Info Header */}
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em', display: { xs: 'none', sm: 'block' } }}>
            {menuItems.find((m) => m.path === location.pathname)?.text || 'Console'}
          </Typography>
          <Box sx={{ display: { xs: 'block', sm: 'none' } }} />

          {/* User operations Panel */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {/* Theme Toggle */}
            <IconButton onClick={toggleTheme} color="inherit" size="small" sx={{ border: '1px solid', borderColor: 'divider', p: 1 }}>
              {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </IconButton>

            {/* Role Chip */}
            <Chip
              label={role || 'Staff'}
              color={getRoleColor(role)}
              size="small"
              sx={{ fontWeight: 700, borderRadius: '8px', px: 0.5 }}
            />

            {/* Profile trigger */}
            <IconButton
              onClick={handleProfileMenuOpen}
              sx={{ p: 0.5, border: '2px solid', borderColor: 'divider' }}
              aria-controls="profile-menu"
              aria-haspopup="true"
            >
              <Avatar
                sx={{
                  bgcolor: 'primary.main',
                  width: 32,
                  height: 32,
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                {user?.full_name?.charAt(0).toUpperCase() || 'U'}
              </Avatar>
            </IconButton>

            {/* Dropdown Menu */}
            <Menu
              id="profile-menu"
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleProfileMenuClose}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 1.5,
                    width: 220,
                    borderRadius: '14px',
                    boxShadow: '0 8px 16px rgba(0,0,0,0.08)',
                  },
                },
              }}
            >
              <Box sx={{ py: 1.5, px: 2 }}>
                <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                  {user?.full_name || 'Guest User'}
                </Typography>
                <Typography variant="caption" noWrap sx={{ color: 'text.secondary', display: 'block' }}>
                  {user?.email || 'guest@example.com'}
                </Typography>
              </Box>
              <Divider />
              <MenuItem onClick={handlePasswordChangeClick} sx={{ py: 1.25, gap: 1.5 }}>
                <KeyRound size={16} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Change Password</Typography>
              </MenuItem>
              <MenuItem onClick={handleLogoutClick} sx={{ color: 'error.main', py: 1.25, gap: 1.5 }}>
                <LogOut size={16} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Log Out</Typography>
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Drawer Components */}
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {/* Mobile View Drawer */}
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH, backgroundImage: 'none' },
          }}
        >
          {drawerContent}
        </Drawer>
        
        {/* Desktop View Drawer */}
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: DRAWER_WIDTH,
              borderRight: '1px solid',
              borderColor: 'divider',
              backgroundImage: 'none',
            },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Main Content Area */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Toolbar /> {/* Offsets static header spacing */}
        <Box sx={{ flexGrow: 1, p: { xs: 2.5, sm: 4 }, display: 'flex', flexDirection: 'column' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
};
