import api from "./api";

const extractArray = (data, preferredKey) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[preferredKey])) return data[preferredKey];
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.schools)) return data.schools;
    return [];
};

export const getCampusUpdates = async (config) => {
    const response = await api.get(
        `${config.endpoint}${config.listPath}`
    );

    return extractArray(response.data, config.listKey);
};

export const getCampusUpdateLookups = async (config) => {
    const results = await Promise.all(
        (config.lookups || []).map(async (lookup) => {
            const response = await api.get(lookup.endpoint);

            const records = extractArray(
                response.data,
                lookup.key
            );

            return [
                lookup.key,
                records.map((record) => ({
                    value: record[lookup.valueKey],
                    label: record[lookup.labelKey]
                }))
            ];
        })
    );

    return Object.fromEntries(results);
};

const buildFormData = (config, values, file) => {
    const formData = new FormData();

    Object.entries(values).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            formData.append(key, String(value));
        }
    });

    if (file) {
        formData.append(config.uploadField, file);
    }

    return formData;
};

export const createCampusUpdate = async (config, values, file) => {
    const formData = buildFormData(config, values, file);

    return api.post(
        `${config.endpoint}${config.createPath}`,
        formData,
        {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        }
    );
};

export const updateCampusUpdate = async (
    config,
    id,
    values,
    file
) => {
    const formData = buildFormData(config, values, file);

    return api.patch(
        `${config.endpoint}${config.updatePath}/${encodeURIComponent(id)}`,
        formData,
        {
            headers: {
                "Content-Type": "multipart/form-data"
            }
        }
    );
};

export const deleteCampusUpdate = async (config, id) => {
    return api.delete(
        `${config.endpoint}${config.deletePath}/${encodeURIComponent(id)}`
    );
};
