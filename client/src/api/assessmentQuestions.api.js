import client from './client';

export const assessmentQuestionsApi = {
  /**
   * Get all authored questions for an assessment
   * @param {string} assessmentId
   */
  getByAssessment: async (assessmentId) => {
    const res = await client.get(`/assessment-questions/assessment/${assessmentId}`);
    return res.data;
  },

  /**
   * Get a single assessment question by ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await client.get(`/assessment-questions/${id}`);
    return res.data;
  },

  /**
   * Create an authored assessment question
   * @param {object} data - { assessment, learningOutcome, questionNumber, questionOrder, questionText, maximumMarks, expectedAnswer, rubric, markingCriteria }
   */
  create: async (data) => {
    const res = await client.post('/assessment-questions', data);
    return res.data;
  },

  /**
   * Update an assessment question
   * @param {string} id
   * @param {object} data - { learningOutcome, questionNumber, questionOrder, questionText, maximumMarks, expectedAnswer, rubric, markingCriteria }
   */
  update: async (id, data) => {
    const res = await client.put(`/assessment-questions/${id}`, data);
    return res.data;
  },

  /**
   * Soft delete an assessment question
   * @param {string} id
   */
  delete: async (id) => {
    const res = await client.delete(`/assessment-questions/${id}`);
    return res.data;
  },
};
