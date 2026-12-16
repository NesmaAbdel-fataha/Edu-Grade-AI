import apiClient from './client';

export const evaluationsApi = {
  /**
   * Evaluate all eligible structured answers for a student paper.
   * @param {string} studentPaperId
   */
  evaluateAll: async (studentPaperId) => {
    const res = await apiClient.post(`/student-papers/${studentPaperId}/evaluations/batch`);
    return res.data;
  },

  /**
   * Request AI evaluation for a structured question-answer pair
   * @param {string} structuredQuestionAnswerId
   */
  request: async (structuredQuestionAnswerId) => {
    const res = await apiClient.post(
      `/structured-question-answers/${structuredQuestionAnswerId}/evaluations`
    );
    return res.data;
  },

  /**
   * List all evaluation attempts for a structured question-answer pair
   * @param {string} structuredQuestionAnswerId
   */
  list: async (structuredQuestionAnswerId) => {
    const res = await apiClient.get(
      `/structured-question-answers/${structuredQuestionAnswerId}/evaluations`
    );
    return res.data;
  },

  /**
   * Get the current active evaluation for a structured question-answer pair
   * @param {string} structuredQuestionAnswerId
   */
  getCurrent: async (structuredQuestionAnswerId) => {
    const res = await apiClient.get(
      `/structured-question-answers/${structuredQuestionAnswerId}/evaluations/current`
    );
    return res.data;
  },

  /**
   * Current evaluation statuses per student paper for one assessment
   * @param {string} assessmentId
   */
  getAssessmentSummary: async (assessmentId) => {
    const res = await apiClient.get(`/assessments/${assessmentId}/evaluations/summary`);
    return res.data;
  },

  /**
   * Get an evaluation record by its evaluation ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await apiClient.get(`/structured-question-answer-evaluations/${id}`);
    return res.data;
  },

  /**
   * Retry a failed evaluation attempt
   * @param {string} id
   */
  retry: async (id) => {
    const res = await apiClient.post(`/structured-question-answer-evaluations/${id}/retry`);
    return res.data;
  },

  /**
   * Approve a proposed AI evaluation
   * @param {string} id
   */
  approve: async (id) => {
    const res = await apiClient.post(`/structured-question-answer-evaluations/${id}/approve`);
    return res.data;
  },

  /**
   * Reject a proposed AI evaluation
   * @param {string} id
   */
  reject: async (id) => {
    const res = await apiClient.post(`/structured-question-answer-evaluations/${id}/reject`);
    return res.data;
  },

  /**
   * Override a proposed AI evaluation with manual marks and teacher feedback
   * @param {string} id
   * @param {{ marks: number, feedback?: string }} data
   */
  override: async (id, data) => {
    const res = await apiClient.post(
      `/structured-question-answer-evaluations/${id}/override`,
      data
    );
    return res.data;
  },

  /**
   * Apply all current approved evaluations for a student paper into a finalized Grade and Outcome Results
   * @param {string} studentPaperId
   */
  apply: async (studentPaperId) => {
    const res = await apiClient.post(`/student-papers/${studentPaperId}/evaluations/apply`);
    return res.data;
  },
};

export default evaluationsApi;
