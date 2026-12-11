export const facultyConfig = {
  singular: "Faculty",
  plural: "Faculties",
  description: "Create and manage your institution's faculties.",
  endpoint: "/faculty",
  createPath: "/addFaculty",
  idKey: "facultyID",
  nameKey: "facultyName",

  fields: [
    {
      key: "facultyID",
      label: "Faculty ID",
      required: true,
    },
    {
      key: "facultyName",
      label: "Faculty name",
      required: true,
    },
    {
      key: "deanID",
      label: "Dean user ID (optional)",
    },
  ],

  tableColumns: [
    { key: "facultyID", label: "Faculty ID" },
    { key: "facultyName", label: "Faculty name" },
    { key: "deanID", label: "Dean ID" },
  ],
};

export const schoolConfig = {
  singular: "School",
  plural: "Schools",
  description: "Organise schools under their respective faculties.",
  endpoint: "/school",
  createPath: "/addSchool",
  idKey: "schoolID",
  nameKey: "schoolName",

  lookups: [
    {
      key: "faculties",
      endpoint: "/faculty",
      valueKey: "facultyID",
      labelKey: "facultyName",
    },
  ],

  fields: [
    {
      key: "schoolID",
      label: "School ID",
      required: true,
    },
    {
      key: "schoolName",
      label: "School name",
      required: true,
    },
    {
      key: "facultyID",
      label: "Parent faculty",
      type: "select",
      optionsKey: "faculties",
      required: true,
    },
    {
      key: "schoolHeadID",
      label: "School head user ID (optional)",
    },
  ],

  tableColumns: [
    { key: "schoolID", label: "School ID" },
    { key: "schoolName", label: "School name" },
    { key: "facultyID", label: "Faculty ID" },
  ],
};

export const departmentConfig = {
  singular: "Department",
  plural: "Departments",
  description: "Manage departments within each school.",
  endpoint: "/department",
  createPath: "/addDepartment",
  idKey: "departmentID",
  nameKey: "departmentName",

  lookups: [
    {
      key: "schools",
      endpoint: "/school",
      valueKey: "schoolID",
      labelKey: "schoolName",
    },
  ],

  fields: [
    {
      key: "departmentID",
      label: "Department ID",
      required: true,
    },
    {
      key: "departmentName",
      label: "Department name",
      required: true,
    },
    {
      key: "schoolID",
      label: "Parent school",
      type: "select",
      optionsKey: "schools",
      required: true,
    },
    {
      key: "departmentHeadID",
      label: "Department head user ID (optional)",
    },
  ],

  tableColumns: [
    { key: "departmentID", label: "Department ID" },
    { key: "departmentName", label: "Department name" },
    { key: "schoolID", label: "School ID" },
  ],
};
