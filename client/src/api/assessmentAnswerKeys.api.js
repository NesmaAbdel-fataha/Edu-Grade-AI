import apiClient from './client';

export const assessmentAnswerKeysApi = {
  getLatest: async (assessmentId) => {
    const response = await apiClient.get(`/assessments/${assessmentId}/answer-keys/latest`);
    return response.data;
  },
  upload: async (assessmentId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`/assessments/${assessmentId}/answer-keys`, formData);
    return response.data;
  },
  download: async (assessmentId, answerKeyId) => {
    const response = await apiClient.get(
      `/assessments/${assessmentId}/answer-keys/${answerKeyId}/file`,
      { responseType: 'blob' }
    );
    return response.data;
  },
  processOCR: async (assessmentId, answerKeyId) => {
    const response = await apiClient.post(`/assessments/${assessmentId}/answer-keys/${answerKeyId}/ocr`);
    return response.data;
  },
  remove: async (assessmentId, answerKeyId) => {
    const response = await apiClient.delete(`/assessments/${assessmentId}/answer-keys/${answerKeyId}`);
    return response.data;
  },
  updateAnswers: async (assessmentId, answerKeyId, answers) => {
    const response = await apiClient.put(
      `/assessments/${assessmentId}/answer-keys/${answerKeyId}/answers`,
      { answers }
    );
    return response.data;
  },
  approve: async (assessmentId, answerKeyId) => {
    const response = await apiClient.post(`/assessments/${assessmentId}/answer-keys/${answerKeyId}/approve`);
    return response.data;
  },
};

export default assessmentAnswerKeysApi;
