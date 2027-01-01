import api from "./api";

/**
 * Load academic records with pagination and filters.
 */
export const getAcademicRecords = async (config, params = {}) => {
  const response = await api.get(config.endpoint, { params });
  return response.data;
};

/**
 * Load related records used by academic dropdowns.
 * Examples: faculties, schools, departments and courses.
 */
export const getAcademicLookups = async (config) => {
  if (!config.lookups?.length) {
    return {};
  }

  const results = await Promise.all(
    config.lookups.map(async (lookup) => {
      const response = await api.get(lookup.endpoint, {
        params: { limit: 200 },
      });

      const items = (response.data.data || []).map((item) => ({
        value: item[lookup.valueKey],
        label: `${item[lookup.valueKey]} — ${item[lookup.labelKey]}`,
        name: item[lookup.labelKey],
        parentID: lookup.parentKey
          ? item[lookup.parentKey]
          : "",
      }));

      return [lookup.key, items];
    })
  );

  return Object.fromEntries(results);
};

/**
 * Create one academic record.
 */
export const createAcademicRecord = async (config, payload) => {
  const response = await api.post(
    `${config.endpoint}${config.createPath}`,
    payload
  );

  return response.data;
};

/**
 * Update an existing academic record.
 */
export const updateAcademicRecord = async (
  config,
  id,
  payload
) => {
  const response = await api.put(
    `${config.endpoint}/${encodeURIComponent(id)}`,
    payload
  );

  return response.data;
};

/**
 * Create multiple academic records.
 */
export const createBulkAcademicRecords = async (
  config,
  rows
) => {
  const response = await api.post(
    `${config.endpoint}/bulk`,
    { items: rows }
  );

  return response.data;
};

/**
 * Delete an academic record.
 */
export const deleteAcademicRecord = async (config, id) => {
  const response = await api.delete(
    `${config.endpoint}/${encodeURIComponent(id)}`
  );

  return response.data;
};
