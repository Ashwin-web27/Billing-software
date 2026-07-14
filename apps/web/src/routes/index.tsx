import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PublicRoute, PrivateRoute, RoleRoute } from './RouteGuards';
import { DashboardLayout } from '../layouts/DashboardLayout';


// Pages
import { SetupPage } from '../pages/SetupPage';
import { LoginPage } from '../pages/LoginPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { RegisterStaffPage } from '../pages/RegisterStaffPage';
import { NotFoundPage } from '../pages/ErrorPages';

// Operational ERP Pages
import { DashboardPage } from '../pages/DashboardPage';
import { ReportsPage } from '../pages/ReportsPage';
import { InvoicesPage } from '../pages/InvoicesPage';
import { PurchaseOrdersPage } from '../pages/PurchaseOrdersPage';
import { PaymentsPage } from '../pages/PaymentsPage';
import { ExpensesPage } from '../pages/ExpensesPage';

import { UserManagementPage } from '../pages/UserManagementPage';
import { CompanySettingsPage } from '../pages/CompanySettingsPage';
import { CustomersPage } from '../pages/CustomersPage';
import { VendorsPage } from '../pages/VendorsPage';
import { ProductsPage } from '../pages/ProductsPage';
import { TaxConfigurationPage } from '../pages/TaxConfigurationPage';
import { QuotationsPage } from '../pages/QuotationsPage';

export const router = createBrowserRouter([
  // Fallback Route: Redirect to dashboard if logged in, otherwise login
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  
  // Public-only Routes
  {
    path: '/setup',
    element: (
      <PublicRoute>
        <SetupPage />
      </PublicRoute>
    ),
  },
  {
    path: '/login',
    element: (
      <PublicRoute>
        <LoginPage />
      </PublicRoute>
    ),
  },
  {
    path: '/forgot-password',
    element: (
      <PublicRoute>
        <ForgotPasswordPage />
      </PublicRoute>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <PublicRoute>
        <ResetPasswordPage />
      </PublicRoute>
    ),
  },
  {
    path: '/verify-email',
    element: (
      <PublicRoute>
        <VerifyEmailPage />
      </PublicRoute>
    ),
  },

  // Private Routes (Inside DashboardLayout)
  {
    path: '/dashboard',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <DashboardPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/products',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <ProductsPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/quotations',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <QuotationsPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/invoices',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <InvoicesPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/purchase-orders',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <PurchaseOrdersPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/payments',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <PaymentsPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/expenses',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <ExpensesPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/customers',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <CustomersPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/vendors',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <VendorsPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/reports',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <ReportsPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/change-password',
    element: (
      <PrivateRoute>
        <DashboardLayout>
          <ChangePasswordPage />
        </DashboardLayout>
      </PrivateRoute>
    ),
  },

  // Admin-only & Staff Read-only Routes
  {
    path: '/company',
    element: (
      <PrivateRoute>
        <RoleRoute allowedRoles={['ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF']}>
          <DashboardLayout>
            <CompanySettingsPage />
          </DashboardLayout>
        </RoleRoute>
      </PrivateRoute>
    ),
  },
  {
    path: '/taxes',
    element: (
      <PrivateRoute>
        <RoleRoute allowedRoles={['ADMIN', 'MANAGER', 'ACCOUNTANT', 'STAFF']}>
          <DashboardLayout>
            <TaxConfigurationPage />
          </DashboardLayout>
        </RoleRoute>
      </PrivateRoute>
    ),
  },
  {
    path: '/users',
    element: (
      <PrivateRoute>
        <RoleRoute allowedRoles={['ADMIN']}>
          <DashboardLayout>
            <UserManagementPage />
          </DashboardLayout>
        </RoleRoute>
      </PrivateRoute>
    ),
  },
  {
    path: '/users/register',
    element: (
      <PrivateRoute>
        <RoleRoute allowedRoles={['ADMIN']}>
          <DashboardLayout>
            <RegisterStaffPage />
          </DashboardLayout>
        </RoleRoute>
      </PrivateRoute>
    ),
  },

  // Catch-all 404 Route
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
