import apiClient from './client';

export const classesApi = {
  /**
   * Get paginated list of classes
   * @param {Object} params - { page, limit, sortBy, q, isActive, subject, academicYear, gradeLevel, semester }
   * @returns {Promise<Object>} { status, data: { docs, totalDocs, limit, page, totalPages, hasNextPage, hasPrevPage } }
   */
  getAll: async (params = {}) => {
    const response = await apiClient.get('/classes', { params });
    return response.data;
  },

  /**
   * Get single class by ID
   * @param {string} id
   * @returns {Promise<Object>} { status, data: { class } }
   */
  getById: async (id) => {
    const response = await apiClient.get(`/classes/${id}`);
    return response.data;
  },

  /**
   * Create a new class
   * @param {Object} classData - { name, subject, academicYear, gradeLevel, semester }
   * @returns {Promise<Object>} { status, data: { class } }
   */
  create: async (classData) => {
    const response = await apiClient.post('/classes', classData);
    return response.data;
  },

  /**
   * Update existing class
   * @param {string} id
   * @param {Object} classData - { name, subject, academicYear, gradeLevel, semester, isActive }
   * @returns {Promise<Object>} { status, data: { class } }
   */
  update: async (id, classData) => {
    const response = await apiClient.put(`/classes/${id}`, classData);
    return response.data;
  },

  /**
   * Delete class (soft delete)
   * @param {string} id
   * @returns {Promise<Object>} { status, message }
   */
  delete: async (id) => {
    const response = await apiClient.delete(`/classes/${id}`);
    return response.data;
  },

  /**
   * Get assessments for a class
   * @param {string} classId
   * @param {Object} params
   * @returns {Promise<Object>} { status, data: { docs, totalDocs, ... } }
   */
  getAssessments: async (classId, params = {}) => {
    const response = await apiClient.get(`/classes/${classId}/assessments`, { params });
    return response.data;
  },

  /**
   * Get mastery summary for a class
   * @param {string} classId
   * @returns {Promise<Object>} { status, data: ... }
   */
  getMastery: async (classId) => {
    const response = await apiClient.get(`/classes/${classId}/mastery`);
    return response.data;
  },
};

export default classesApi;
