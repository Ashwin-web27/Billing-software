import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingOverlay } from '../components/Feedback';
import { ForbiddenPage } from '../pages/ErrorPages';
import type { UserRole } from '../types/auth';
import { getDefaultVisiblePage, hasVisiblePageAccess } from '../constants/visiblePages';


interface GuardProps {
  children: React.ReactNode;
}

// Public-only Routes (Login, Setup, Forgot Password, Reset Password)
export const PublicRoute: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Initializing secure connection..." />;
  }

  if (isAuthenticated) {
    // Redirect to dashboard if logged in, preservation of history location state
    const from = (location.state as any)?.from?.pathname || getDefaultVisiblePage(user);
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
};

// Authenticated Private Routes
export const PrivateRoute: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Loading your dashboard..." />;
  }

  if (!isAuthenticated) {
    // Redirect to login but save the current location they tried to go to
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!hasVisiblePageAccess(user, location.pathname)) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
};

// Role-restricted Routes (e.g., ADMIN only)
interface RoleRouteProps extends GuardProps {
  allowedRoles: UserRole[];
}

export const RoleRoute: React.FC<RoleRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, isInitializing, role, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Verifying user privileges..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const allowsAnyStaffRole = allowedRoles.includes('STAFF');
  const hasRoleAccess = role === 'ADMIN' || Boolean(role && allowedRoles.includes(role));
  const hasCustomRolePageAccess = allowsAnyStaffRole && hasVisiblePageAccess(user, location.pathname);

  if (!hasRoleAccess && !hasCustomRolePageAccess) {
    // Renders the 403 Forbidden layout directly instead of silent navigation
    return <ForbiddenPage />;
  }

  return <>{children}</>;
};
