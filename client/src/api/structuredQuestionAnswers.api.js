import apiClient from './client';

export const structuredQuestionAnswersApi = {
  /**
   * Segment completed OCR extraction into structured question-answer pairs
   * @param {string} studentPaperId
   */
  segment: async (studentPaperId) => {
    const res = await apiClient.post(`/student-papers/${studentPaperId}/ocr/segment`);
    return res.data;
  },

  /**
   * Get all structured Q&A pairs for a student paper
   * @param {string} studentPaperId
   */
  getByPaper: async (studentPaperId) => {
    const res = await apiClient.get(`/structured-question-answers/paper/${studentPaperId}`);
    return res.data;
  },

  /**
   * Get all structured Q&A pairs for an assessment
   * @param {string} assessmentId
   */
  getByAssessment: async (assessmentId) => {
    const res = await apiClient.get(`/structured-question-answers/assessment/${assessmentId}`);
    return res.data;
  },

  /**
   * Get all structured Q&A pairs for a student
   * @param {string} studentId
   */
  getByStudent: async (studentId) => {
    const res = await apiClient.get(`/structured-question-answers/student/${studentId}`);
    return res.data;
  },

  /**
   * Get all structured Q&A pairs for an OCR extraction
   * @param {string} ocrExtractionId
   */
  getByOcrExtraction: async (ocrExtractionId) => {
    const res = await apiClient.get(`/structured-question-answers/ocr/${ocrExtractionId}`);
    return res.data;
  },

  /**
   * Get a single structured Q&A pair by ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await apiClient.get(`/structured-question-answers/${id}`);
    return res.data;
  },

  /**
   * Create a structured Q&A pair manually
   * @param {object} data
   */
  create: async (data) => {
    const res = await apiClient.post('/structured-question-answers', data);
    return res.data;
  },

  /**
   * Update a structured Q&A pair
   * @param {string} id
   * @param {object} data
   */
  update: async (id, data) => {
    const res = await apiClient.put(`/structured-question-answers/${id}`, data);
    return res.data;
  },

  /**
   * Delete a structured Q&A pair
   * @param {string} id
   */
  delete: async (id) => {
    const res = await apiClient.delete(`/structured-question-answers/${id}`);
    return res.data;
  },
};

export default structuredQuestionAnswersApi;
