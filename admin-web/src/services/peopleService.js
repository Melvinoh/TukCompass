import api from "./api";
import { peopleConfig } from "../config/peopleConfig";

const getData = (response) => response.data;

const peopleService = {
  async getPeople(params = {}) {
    return getData(
      await api.get(peopleConfig.endpoint, { params })
    );
  },

  async getSchools() {
    return getData(
      await api.get(peopleConfig.options.schools)
    );
  },

  async getDepartments() {
    return getData(
      await api.get(peopleConfig.options.departments)
    );
  },

  async getCourses(params = {}) {
    return getData(
      await api.get(peopleConfig.options.courses, { params })
    );
  },

  async getClasses(courseID) {
    return getData(
      await api.get(peopleConfig.options.classes, {
        params: { courseID },
      })
    );
  },

  async createPerson(payload) {
    return getData(
      await api.post(peopleConfig.createEndpoint, payload)
    );
  },

  async bulkCreatePeople(payload) {
    return getData(
      await api.post(peopleConfig.bulkEndpoint, payload)
    );
  },

  async updatePerson(userID, payload) {
    return getData(
      await api.put(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}`,
        payload
      )
    );
  },

  async deactivatePerson(userID) {
    return getData(
      await api.delete(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}`
      )
    );
  },

  async updatePersonStatus(userID, status) {
    return getData(
      await api.patch(
        `${peopleConfig.endpoint}/${encodeURIComponent(userID)}/status`,
        { status }
      )
    );
  },
};

export default peopleService;