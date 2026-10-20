import client from './client';

export const studentPapersApi = {
  /**
   * Upload and submit a student paper with image files
   * @param {FormData} formData - Contains `student`, `assessment`, and `files`
   */
  upload: async (formData) => {
    const res = await client.post('/student-papers', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  /**
   * Get a single student paper by ID
   * @param {string} id
   */
  getById: async (id) => {
    const res = await client.get(`/student-papers/${id}`);
    return res.data;
  },

  /**
   * Get all papers submitted for an assessment
   * @param {string} assessmentId
   */
  getByAssessment: async (assessmentId) => {
    const res = await client.get(`/student-papers/assessment/${assessmentId}`);
    return res.data;
  },

  /**
   * Get all papers submitted for a student
   * @param {string} studentId
   */
  getByStudent: async (studentId) => {
    const res = await client.get(`/student-papers/student/${studentId}`);
    return res.data;
  },

  /**
   * Update workflow status (ocrStatus, correctionStatus, teacherReviewStatus)
   * @param {string} id
   * @param {object} statusUpdates
   */
  updateWorkflow: async (id, statusUpdates) => {
    const res = await client.put(`/student-papers/${id}/workflow`, statusUpdates);
    return res.data;
  },

  /**
   * Soft delete a student paper
   * @param {string} id
   */
  delete: async (id) => {
    const res = await client.delete(`/student-papers/${id}`);
    return res.data;
  },

  /**
   * Trigger OCR processing for a student paper
   * @param {string} id
   */
  processOCR: async (id) => {
    const res = await client.post(`/student-papers/${id}/ocr`);
    return res.data;
  },

  /**
   * Get OCR extractions history for a student paper
   * @param {string} id
   */
  getExtractions: async (id) => {
    const res = await client.get(`/student-papers/${id}/ocr-extractions`);
    return res.data;
  },
};
