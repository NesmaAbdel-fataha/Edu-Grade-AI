import client from './client';

export const assessmentsApi = {
  /**
   * Get all assessments with search, filter, pagination
   * @param {object} params - { page, limit, sortBy, q, classId, subject, type, status, startDate, endDate }
   */
  getAll: async (params = {}) => {
    const res = await client.get('/assessments', { params });
    return res.data;
  },

  /**
   * Get a single assessment by ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await client.get(`/assessments/${id}`);
    return res.data;
  },

  /**
   * Create an assessment
   * @param {object} data - { title, type, class, subject, totalMarks, date, notes }
   */
  create: async (data) => {
    const res = await client.post('/assessments', data);
    return res.data;
  },

  /**
   * Update an assessment
   * @param {string} id
   * @param {object} data - { title, type, class, subject, totalMarks, date, notes, status }
   */
  update: async (id, data) => {
    const res = await client.put(`/assessments/${id}`, data);
    return res.data;
  },

  /**
   * Soft delete an assessment
   * @param {string} id
   */
  delete: async (id) => {
    const res = await client.delete(`/assessments/${id}`);
    return res.data;
  },

  /**
   * Publish an assessment
   * @param {string} id
   */
  publish: async (id) => {
    const res = await client.post(`/assessments/${id}/publish`);
    return res.data;
  },

  /**
   * Close an assessment
   * @param {string} id
   */
  close: async (id) => {
    const res = await client.post(`/assessments/${id}/close`);
    return res.data;
  },

  /**
   * Get assessments for a specific class
   * @param {string} classId
   * @param {object} params
   */
  getByClassId: async (classId, params = {}) => {
    const res = await client.get(`/classes/${classId}/assessments`, { params });
    return res.data;
  },
};
