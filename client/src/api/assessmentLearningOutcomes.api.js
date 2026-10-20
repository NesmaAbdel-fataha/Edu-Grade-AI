import client from './client';

export const assessmentLearningOutcomesApi = {
  /**
   * Get all learning outcome mappings and mark allocation for an assessment
   * @param {string} assessmentId
   */
  getByAssessment: async (assessmentId) => {
    const res = await client.get(`/assessments/${assessmentId}/learning-outcomes`);
    return res.data;
  },

  /**
   * Assign a learning outcome to an assessment with maximum marks
   * @param {string} assessmentId
   * @param {object} data - { learningOutcome, maximumMarks }
   */
  assign: async (assessmentId, data) => {
    const res = await client.post(`/assessments/${assessmentId}/learning-outcomes`, data);
    return res.data;
  },

  /**
   * Update an assessment learning outcome mapping (maximum marks)
   * @param {string} mappingId
   * @param {object} data - { maximumMarks }
   */
  update: async (mappingId, data) => {
    const res = await client.put(`/assessment-learning-outcomes/${mappingId}`, data);
    return res.data;
  },

  /**
   * Delete an assessment learning outcome mapping
   * @param {string} mappingId
   */
  delete: async (mappingId) => {
    const res = await client.delete(`/assessment-learning-outcomes/${mappingId}`);
    return res.data;
  },

  /**
   * Get all assessments that use a particular learning outcome
   * @param {string} learningOutcomeId
   */
  getByOutcome: async (learningOutcomeId) => {
    const res = await client.get(`/learning-outcomes/${learningOutcomeId}/assessments`);
    return res.data;
  },
};
