import api from "./api";

const BASE_URL = "/clubSports/admin";

const clubSportsService = {
  async getRecords(type, params = {}) {
    const response = await api.get(`${BASE_URL}/list`, {
      params: {
        ...params,
        type,
      },
    });

    return response.data;
  },

  async getPatrons() {
    const response = await api.get(`${BASE_URL}/patrons`);
    return response.data;
  },

  async createRecord(formData) {
    const response = await api.post(
      BASE_URL,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  },

  async updateRecord(id, formData) {
    const response = await api.patch(
      `${BASE_URL}/${encodeURIComponent(id)}`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  },

  async deleteRecord(id) {
    const response = await api.delete(
      `${BASE_URL}/${encodeURIComponent(id)}`
    );

    return response.data;
  },

  async getMembers(id) {
    const response = await api.get(
      `${BASE_URL}/${encodeURIComponent(id)}/members`
    );

    return response.data;
  },
};

export default clubSportsService;
