import client from './client';

export const assessmentExamPapersApi = {
  getLatest: async (assessmentId) => {
    const response = await client.get(`/assessments/${assessmentId}/exam-papers/latest`);
    return response.data;
  },
  upload: async (assessmentId, file) => {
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
