import client from './client';

export const learningOutcomesApi = {
  /**
   * Get all learning outcomes with pagination & filters
   * @param {object} params - { page, limit, sortBy, subject }
   */
  getAll: async (params = {}) => {
    const res = await client.get('/learning-outcomes', { params });
    return res.data;
  },

  /**
   * Get a single learning outcome by ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await client.get(`/learning-outcomes/${id}`);
    return res.data;
  },

  /**
   * Create a new learning outcome
   * @param {object} data - { subject, title, code, description }
   */
  create: async (data) => {
    const res = await client.post('/learning-outcomes', data);
    return res.data;
  },

  /**
   * Update an existing learning outcome
   * @param {string} id
   * @param {object} data - { subject, title, code, description, isActive }
   */
  update: async (id, data) => {
    const res = await client.put(`/learning-outcomes/${id}`, data);
    return res.data;
  },

  /**
   * Soft delete a learning outcome
   * @param {string} id
   */
  delete: async (id) => {
    const res = await client.delete(`/learning-outcomes/${id}`);
    return res.data;
  },

  /**
   * Get assessments associated with this learning outcome
   * @param {string} id
   */
  getAssessments: async (id) => {
    const res = await client.get(`/learning-outcomes/${id}/assessments`);
    return res.data;
  },
};
