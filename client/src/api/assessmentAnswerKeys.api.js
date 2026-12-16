import apiClient from './client';

export const assessmentAnswerKeysApi = {
  getLatest: async (assessmentId) => {
    const response = await apiClient.get(`/assessments/${assessmentId}/answer-keys/latest`);
    return response.data;
  },
  upload: async (assessmentId, file) => {
    try {
      const initRes = await apiClient.post(`/assessments/${assessmentId}/answer-keys/direct-upload-url`, {
        originalname: file.name,
        mimetype: file.type,
        size: file.size,
      });

      if (initRes.data?.data?.directUpload && initRes.data?.data?.uploadUrl) {
        const { uploadUrl, fileName } = initRes.data.data;
        const uploadRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!uploadRes.ok) {
          throw new Error(`Direct upload failed with status ${uploadRes.status}`);
        }
        const confirmRes = await apiClient.post(`/assessments/${assessmentId}/answer-keys/confirm-direct-upload`, {
          fileName,
          originalName: file.name,
          mimeType: file.type,
          fileSize: file.size,
        });
        return confirmRes.data;
      }
    } catch (err) {
      if (err.response?.status === 400 || err.response?.status === 403 || err.response?.status === 404) {
        throw err;
      }
    }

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
