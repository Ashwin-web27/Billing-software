import React, { createContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { User, Company, TokenResponse, UserRole } from '../types/auth';
import { apiClient } from '../api/client';


interface AuthContextType {
  isAuthenticated: boolean;
  isInitializing: boolean;
  user: User | null;
  company: Company | null;
  role: UserRole | null;
  accessToken: string | null;
  login: (data: TokenResponse, rememberMe: boolean) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updatedUser: User) => void;
  updateCompany: (updatedCompany: Company) => void;
  checkSetupStatus: () => Promise<boolean>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  // Checks if the database is initialized (companies & users exist)
  const checkSetupStatus = useCallback(async (): Promise<boolean> => {
    try {
      // Setup endpoint is active if uninitialized, otherwise returns 403.
      // We do a light check or probe if needed, or check routes.
      // If we attempt a check, we can verify by querying the api.
      const response = await apiClient.get('/api/v1/company/');
      // If we get an empty array or the request succeeds, it means setup is completed.
      return response.data !== undefined;
    } catch (err: any) {
      if (err.response?.status === 403 && err.response?.data?.detail?.includes('initialized')) {
        return true; // Already initialized
      }
      // If setup is not initialized, setup endpoint would be available.
      // We can also assume if setup endpoint works or company returns specific errors, it's not setup.
      return false;
    }
  }, []);

  // Hydrate auth state from Storage (localStorage or sessionStorage)
  const hydrateAuth = useCallback(async () => {
    const storedAccessToken = localStorage.getItem('auth_access_token') || sessionStorage.getItem('auth_access_token');
    const storedRefreshToken = localStorage.getItem('auth_refresh_token') || sessionStorage.getItem('auth_refresh_token');
    const storedUserStr = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');

    if (storedAccessToken && storedRefreshToken && storedUserStr) {
      try {
        setAccessToken(storedAccessToken);
        const parsedUser = JSON.parse(storedUserStr) as User;
        setUser(parsedUser);

        // Fetch fresh profile details and company info
        const userProfileRes = await apiClient.get<User>('/api/v1/auth/me');
        const refreshedUser = userProfileRes.data;
        setUser(refreshedUser);

        // Persist updated user
        const isLocal = !!localStorage.getItem('auth_access_token');
        const storage = isLocal ? localStorage : sessionStorage;
        storage.setItem('auth_user', JSON.stringify(refreshedUser));

        if (refreshedUser.company_id) {
          try {
            const companyRes = await apiClient.get<Company>(`/api/v1/company/${refreshedUser.company_id}`);
            setCompany(companyRes.data);
          } catch (companyErr) {
            console.error('Failed to load company details:', companyErr);
          }
        }
      } catch (err) {
        console.error('Session restoration failed, clearing session:', err);
        // Clear broken tokens
        localStorage.removeItem('auth_access_token');
        localStorage.removeItem('auth_refresh_token');
        localStorage.removeItem('auth_user');
        sessionStorage.removeItem('auth_access_token');
        sessionStorage.removeItem('auth_refresh_token');
        sessionStorage.removeItem('auth_user');
      }
    }
    setIsInitializing(false);
  }, []);

  useEffect(() => {
    hydrateAuth();
  }, [hydrateAuth]);

  // Handle Login
  const login = useCallback(async (data: TokenResponse, rememberMe: boolean) => {
    const storage = rememberMe ? localStorage : sessionStorage;
    
    storage.setItem('auth_access_token', data.access_token);
    if (data.refresh_token) {
      storage.setItem('auth_refresh_token', data.refresh_token);
    }
    storage.setItem('auth_user', JSON.stringify(data.user));

    setAccessToken(data.access_token);
    setUser(data.user);

    // Fetch company info
    if (data.user.company_id) {
      try {
        const companyRes = await apiClient.get<Company>(`/api/v1/company/${data.user.company_id}`);
        setCompany(companyRes.data);
      } catch (companyErr) {
        console.error('Failed to fetch company details during login:', companyErr);
      }
    }
  }, []);

  // Handle Logout
  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('auth_refresh_token') || sessionStorage.getItem('auth_refresh_token');
    
    // Attempt graceful backend session revocation, but proceed anyway
    if (refreshToken) {
      try {
        await apiClient.post('/api/v1/auth/logout', { refresh_token: refreshToken });
      } catch (err) {
        console.warn('Backend logout failed:', err);
      }
    }

    localStorage.removeItem('auth_access_token');
    localStorage.removeItem('auth_refresh_token');
    localStorage.removeItem('auth_user');
    sessionStorage.removeItem('auth_access_token');
    sessionStorage.removeItem('auth_refresh_token');
    sessionStorage.removeItem('auth_user');

    setAccessToken(null);
    setUser(null);
    setCompany(null);
  }, []);

  const updateUser = useCallback((updatedUser: User) => {
    setUser(updatedUser);
    const isLocal = !!localStorage.getItem('auth_access_token');
    const storage = isLocal ? localStorage : sessionStorage;
    storage.setItem('auth_user', JSON.stringify(updatedUser));
  }, []);

  const updateCompany = useCallback((updatedCompany: Company) => {
    setCompany(updatedCompany);
  }, []);

  // Listen to the global logout event dispatched by axios client on refresh failure
  useEffect(() => {
    const handleGlobalLogout = () => {
      setAccessToken(null);
      setUser(null);
      setCompany(null);
      setIsInitializing(false);
    };

    window.addEventListener('auth:logout', handleGlobalLogout);
    return () => {
      window.removeEventListener('auth:logout', handleGlobalLogout);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!accessToken && !!user,
        isInitializing,
        user,
        company,
        role: user ? user.role : null,
        accessToken,
        login,
        logout,
        updateUser,
        updateCompany,
        checkSetupStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
