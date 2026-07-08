import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingOverlay } from '../components/Feedback';
import { ForbiddenPage } from '../pages/ErrorPages';
import type { UserRole } from '../types/auth';


interface GuardProps {
  children: React.ReactNode;
}

// Public-only Routes (Login, Setup, Forgot Password, Reset Password)
export const PublicRoute: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Initializing secure connection..." />;
  }

  if (isAuthenticated) {
    // Redirect to dashboard if logged in, preservation of history location state
    const from = (location.state as any)?.from?.pathname || '/dashboard';
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
};

// Authenticated Private Routes
export const PrivateRoute: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Loading your dashboard..." />;
  }

  if (!isAuthenticated) {
    // Redirect to login but save the current location they tried to go to
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

// Role-restricted Routes (e.g., ADMIN only)
interface RoleRouteProps extends GuardProps {
  allowedRoles: UserRole[];
}

export const RoleRoute: React.FC<RoleRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, isInitializing, role } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingOverlay open={true} message="Verifying user privileges..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!role || !allowedRoles.includes(role)) {
    // Renders the 403 Forbidden layout directly instead of silent navigation
    return <ForbiddenPage />;
  }

  return <>{children}</>;
};
