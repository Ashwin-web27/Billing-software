import axios, { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';


// Get baseline API URL. In development Vite proxies '/api/v1' to 'http://localhost:8000/api/v1'.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Flag to track token refresh state to queue concurrent requests
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

// Request Interceptor: Attach Access Token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('auth_access_token') || sessionStorage.getItem('auth_access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle Token Expiration & Global Errors
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // Check if error is due to authentication credentials
    const isUnauthorized = error.response?.status === 401;
    const isAuthRoute = 
      originalRequest.url?.includes('/auth/login') || 
      originalRequest.url?.includes('/auth/refresh') ||
      originalRequest.url?.includes('/setup');

    if (isUnauthorized && !isAuthRoute && originalRequest && !originalRequest._retry) {
      if (isRefreshing) {
        // If already refreshing, wait for it to complete
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              resolve(apiClient(originalRequest));
            },
            reject: (err) => {
              reject(err);
            },
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      // Extract refresh token from storage
      const refreshToken = localStorage.getItem('auth_refresh_token') || sessionStorage.getItem('auth_refresh_token');

      if (!refreshToken) {
        isRefreshing = false;
        triggerGlobalLogout();
        return Promise.reject(error);
      }

      try {
        // Call token refresh endpoint using standard axios to bypass interceptor logic
        const refreshResponse = await axios.post(`${API_BASE}/api/v1/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token: newRefreshToken } = refreshResponse.data;

        // Persist new tokens depending on original storage location
        const isLocalStorage = !!localStorage.getItem('auth_access_token');
        const storage = isLocalStorage ? localStorage : sessionStorage;

        storage.setItem('auth_access_token', access_token);
        if (newRefreshToken) {
          storage.setItem('auth_refresh_token', newRefreshToken);
        }

        // Apply new token to client config and original request
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
        }

        processQueue(null, access_token);
        isRefreshing = false;

        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        triggerGlobalLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Triggers global logout sequence by cleaning storage and alerting AuthContext via custom event
function triggerGlobalLogout() {
  localStorage.removeItem('auth_access_token');
  localStorage.removeItem('auth_refresh_token');
  localStorage.removeItem('auth_user');
  sessionStorage.removeItem('auth_access_token');
  sessionStorage.removeItem('auth_refresh_token');
  sessionStorage.removeItem('auth_user');
  
  // Dispatch custom window event that AuthProvider will listen to
  window.dispatchEvent(new Event('auth:logout'));
}
