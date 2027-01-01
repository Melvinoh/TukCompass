import api from "./api";
import { peopleConfig } from "../config/peopleConfig";

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message ||
  error.response?.data?.error ||
  fallback;

export const peopleService = {
  async getPeople(params = {}) {
    try {
      const response = await api.get(peopleConfig.endpoint, {
        params,
      });

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to load accounts.")
      );
    }
  },

  async getSchools() {
    try {
      const response = await api.get(
        peopleConfig.options.schools
      );

      return response.data.data || [];
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to load schools.")
      );
    }
  },

  async getDepartments() {
    try {
      const response = await api.get(
        peopleConfig.options.departments
      );

      return response.data.data || [];
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to load departments.")
      );
    }
  },

  async getCourses(params = {}) {
    try {
      const response = await api.get(
        peopleConfig.options.courses,
        { params }
      );

      return response.data.data || [];
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to load courses.")
      );
    }
  },

  async getCoursesBySchool(schoolID) {
    if (!schoolID) return [];

    return this.getCourses({ schoolID });
  },

  async getClasses(courseID) {
    if (!courseID) return [];

    try {
      const response = await api.get(
        peopleConfig.options.classes,
        {
          params: { courseID },
        }
      );

      return response.data.data || [];
    } catch (error) {
      throw new Error(
        getErrorMessage(
          error,
          "Unable to load classes for this course."
        )
      );
    }
  },

  async createPerson(payload) {
    try {
      const response = await api.post(
        peopleConfig.createEndpoint,
        payload
      );

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to create account.")
      );
    }
  },

  async bulkCreatePeople(payload) {
    try {
      const response = await api.post(
        peopleConfig.bulkEndpoint,
        payload
      );

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Bulk registration failed.")
      );
    }
  },

  async updatePerson(userID, payload) {
    try {
      const response = await api.put(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}`,
        payload
      );

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to update account.")
      );
    }
  },

  async deactivatePerson(userID) {
    try {
      const response = await api.delete(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}`
      );

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to deactivate account.")
      );
    }
  },

  async updatePersonStatus(userID, status) {
    try {
      const response = await api.patch(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}/status`,
        { status }
      );

      return response.data;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Unable to update account status.")
      );
    }
  },
};

export default peopleService;
