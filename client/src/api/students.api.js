import apiClient from './client';

export const studentsApi = {
  /**
   * Get paginated list of students
   * @param {Object} params - { page, limit, sortBy, q, classId, isActive }
   * @returns {Promise<Object>} { status, data: { docs, totalDocs, limit, page, totalPages, hasNextPage, hasPrevPage } }
   */
  getAll: async (params = {}) => {
    const response = await apiClient.get('/students', { params });
    return response.data;
  },

  /**
   * Get single student by ID
   * @param {string} id
   * @returns {Promise<Object>} { status, data: { student } }
   */
  getById: async (id) => {
    const response = await apiClient.get(`/students/${id}`);
    return response.data;
  },

  /**
   * Create a new student
   * @param {Object} studentData - { firstName, lastName, rollNumber, class, guardianName, guardianPhone, notes }
   * @returns {Promise<Object>} { status, data: { student } }
   */
  create: async (studentData) => {
    const response = await apiClient.post('/students', studentData);
    return response.data;
  },

  /**
   * Update student
   * @param {string} id
   * @param {Object} studentData - { firstName, lastName, rollNumber, class, guardianName, guardianPhone, notes, isActive }
   * @returns {Promise<Object>} { status, data: { student } }
   */
  update: async (id, studentData) => {
    const response = await apiClient.put(`/students/${id}`, studentData);
    return response.data;
  },

  /**
   * Delete student (soft delete)
   * @param {string} id
   * @returns {Promise<Object>} { status, message }
   */
  delete: async (id) => {
    const response = await apiClient.delete(`/students/${id}`);
    return response.data;
  },

  /**
   * Bulk import students via Excel file (.xlsx)
   * @param {string} classId
   * @param {File} file
   * @returns {Promise<Object>} { status, data: { inserted, skipped, failed } }
   */
  importExcel: async (classId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('class', classId);

    const response = await apiClient.post('/students/import', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Get student grades
   * @param {string} studentId
   * @param {Object} params
   * @returns {Promise<Object>} { status, data: { docs, totalDocs, ... } }
   */
  getGrades: async (studentId, params = {}) => {
    const response = await apiClient.get(`/students/${studentId}/grades`, { params });
    return response.data;
  },

  /**
   * Get student learning outcome results
   * @param {string} studentId
   * @returns {Promise<Object>} { status, data: ... }
   */
  getLearningOutcomes: async (studentId) => {
    const response = await apiClient.get(`/students/${studentId}/learning-outcome-results`);
    return response.data;
  },

  /**
   * Get student mastery
   * @param {string} studentId
   * @returns {Promise<Object>} { status, data: ... }
   */
  getMastery: async (studentId) => {
    const response = await apiClient.get(`/students/${studentId}/mastery`);
    return response.data;
  },

  /**
   * Get student learning gaps
   * @param {string} studentId
   * @returns {Promise<Object>} { status, data: ... }
   */
  getLearningGaps: async (studentId) => {
    const response = await apiClient.get(`/students/${studentId}/learning-gaps`);
    return response.data;
  },
};

export default studentsApi;
