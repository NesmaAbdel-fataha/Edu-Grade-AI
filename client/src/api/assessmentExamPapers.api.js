import client from './client';

export const assessmentExamPapersApi = {
  getLatest: async (assessmentId) => {
    const response = await client.get(`/assessments/${assessmentId}/exam-papers/latest`);
    return response.data;
  },
  upload: async (assessmentId, file) => {
    try {
      const initRes = await client.post(`/assessments/${assessmentId}/exam-papers/direct-upload-url`, {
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
        const confirmRes = await client.post(`/assessments/${assessmentId}/exam-papers/confirm-direct-upload`, {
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
    const response = await client.post(`/assessments/${assessmentId}/exam-papers`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  download: async (assessmentId, examPaperId) => {
    const response = await client.get(
      `/assessments/${assessmentId}/exam-papers/${examPaperId}/file`,
      { responseType: 'blob' }
    );
    return response.data;
  },
  processOCR: async (assessmentId, examPaperId) => {
    const response = await client.post(`/assessments/${assessmentId}/exam-papers/${examPaperId}/ocr`);
    return response.data;
  },
  remove: async (assessmentId, examPaperId) => {
    const response = await client.delete(`/assessments/${assessmentId}/exam-papers/${examPaperId}`);
    return response.data;
  },
  updateQuestions: async (assessmentId, examPaperId, questions) => {
    const response = await client.put(
      `/assessments/${assessmentId}/exam-papers/${examPaperId}/questions`,
      { questions }
    );
    return response.data;
  },
  confirmQuestions: async (assessmentId, examPaperId) => {
    const response = await client.post(
      `/assessments/${assessmentId}/exam-papers/${examPaperId}/confirm`
    );
    return response.data;
  },
};

export default assessmentExamPapersApi;
