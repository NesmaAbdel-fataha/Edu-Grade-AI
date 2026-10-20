import apiClient from './client';

export const authApi = {
  /**
   * Log in user
   * @param {Object} credentials - { email, password }
   * @returns {Promise<Object>} { status, data: { user, accessToken } }
   */
  login: async (credentials) => {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data;
  },

  /**
   * Register a new teacher account
   * @param {Object} userData - { firstName, lastName, email, password }
   * @returns {Promise<Object>} { status, data: { user } }
   */
  register: async (userData) => {
    const response = await apiClient.post('/auth/register', userData);
    return response.data;
  },

  /**
   * Refresh access token using httpOnly cookie
   * @returns {Promise<Object>} { status, data: { accessToken } }
   */
  refresh: async () => {
    const response = await apiClient.post('/auth/refresh');
    return response.data;
  },

  /**
   * Log out user and clear refresh token cookie
   * @returns {Promise<Object>} { status, message }
   */
  logout: async () => {
    const response = await apiClient.post('/auth/logout');
    return response.data;
  },

  /**
   * Get current authenticated user details
   * @returns {Promise<Object>} { status, data: { user } }
   */
  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  /**
   * Change password for current authenticated user
   * @param {Object} passwords - { currentPassword, newPassword }
   * @returns {Promise<Object>} { status, message }
   */
  changePassword: async (passwords) => {
    const response = await apiClient.post('/auth/change-password', passwords);
    return response.data;
  },
};

export default authApi;
