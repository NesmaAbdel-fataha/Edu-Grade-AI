import apiClient from './client';

export const gradesApi = {
  getAll: async (params = {}) => {
    const response = await apiClient.get('/grades', { params });
    return response.data;
  },
  update: async (gradeId, data) => {
    const response = await apiClient.put(`/grades/${gradeId}`, data);
    return response.data;
  },
};

export default gradesApi;
