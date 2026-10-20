import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { getInitialLanguage, localizeApiError } from '../i18n/translations';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    config.headers['Accept-Language'] = window.localStorage.getItem('edugrade-language') === 'ar' ? 'ar' : 'en';
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    console.log('[API REQUEST]', config.method?.toUpperCase(), config.baseURL, config.url);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.data && typeof error.response.data === 'object') {
      const localized = localizeApiError(error, getInitialLanguage());
      error.response.data.message = localized.message;
      if (localized.errors) error.response.data.errors = localized.errors;
    }
    const originalRequest = error.config;

    // If no response or status is not 401, reject immediately
    if (!error.response || error.response.status !== 401) {
      return Promise.reject(error);
    }

    // Do not attempt to refresh if the request was to auth endpoints that shouldn't trigger refresh
    const requestUrl = originalRequest?.url || '';
    if (
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/logout') ||
      requestUrl.includes('/auth/register')
    ) {
      return Promise.reject(error);
    }

    // Prevent infinite loop if already retried
    if (originalRequest._retry) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      // If a refresh is already in progress, queue this request
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        })
        .catch((err) => {
          return Promise.reject(err);
        });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      // Direct call to refresh endpoint using axios directly to avoid interceptor recursion
      const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000/api/v1';
      const refreshResponse = await axios.post(
        `${baseURL}/auth/refresh`,
        {},
        { withCredentials: true }
      );

      const newAccessToken =
        refreshResponse.data?.data?.accessToken || refreshResponse.data?.accessToken;

      if (!newAccessToken) {
        throw new Error('No access token returned from refresh');
      }

      // Update auth store with new token
      useAuthStore.getState().setToken(newAccessToken);

      // Process any queued requests
      processQueue(null, newAccessToken);

      // Retry the original request with the new access token
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      // Process queue with error
      processQueue(refreshError, null);

      // Clear auth state
      useAuthStore.getState().clearAuth();

      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
