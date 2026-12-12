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
            required: true
        },
        {
            key: "facultyName",
            label: "Faculty name",
            required: true
        },
        {
            key: "registrationPrefix",
            label: "Registration prefix",
            required: true,
            placeholder: "e.g. E or S"
        },
        {
            key: "deanID",
            label: "Dean user ID (optional)"
        }
    ],

    tableColumns: [
        {
            key: "facultyID",
            label: "Faculty ID"
        },
        {
            key: "facultyName",
            label: "Faculty name"
        },
        {
            key: "registrationPrefix",
            label: "Registration prefix"
        },
        {
            key: "deanID",
            label: "Dean ID"
        }
    ]
};

export const schoolConfig = {
    singular: "School",
    plural: "Schools",
    description: "Organise schools under their respective faculties.",
    endpoint: "/school",
    createPath: "/addSchool",
    idKey: "schoolID",
    nameKey: "schoolName",

    filters: {
        type: "faculty-chips",
        lookupKey: "faculties",
        param: "facultyID"
    },

    lookups: [
        {
            key: "faculties",
            endpoint: "/faculty",
            valueKey: "facultyID",
            labelKey: "facultyName"
        }
    ],

    fields: [
        {
            key: "schoolID",
            label: "School ID",
            required: true
        },
        {
            key: "schoolName",
            label: "School name",
            required: true
        },
        {
            key: "facultyID",
            label: "Parent faculty",
            type: "select",
            optionsKey: "faculties",
            required: true
        },
        {
            key: "registrationPrefix",
            label: "Registration prefix",
            required: true,
            placeholder: "e.g. C"
        },
        {
            key: "schoolHeadID",
            label: "School head user ID (optional)"
        }
    ],

    tableColumns: [
        {
            key: "schoolID",
            label: "School ID"
        },
        {
            key: "schoolName",
            label: "School name"
        },
        {
            key: "facultyID",
            label: "Faculty ID"
        },
        {
            key: "registrationPrefix",
            label: "Registration prefix"
        }
    ]
};

export const departmentConfig = {
    singular: "Department",
    plural: "Departments",
    description: "Manage departments within each school.",
    endpoint: "/department",
    createPath: "/addDepartment",
    idKey: "departmentID",
    nameKey: "departmentName",

    filters: {
        type: "faculty-school",
        facultyLookupKey: "faculties",
        schoolLookupKey: "schools",
        schoolParam: "schoolID"
    },

    lookups: [
        {
            key: "faculties",
            endpoint: "/faculty",
            valueKey: "facultyID",
            labelKey: "facultyName"
        },
        {
            key: "schools",
            endpoint: "/school",
            valueKey: "schoolID",
            labelKey: "schoolName",
            parentKey: "facultyID"
        }
    ],

    fields: [
        {
            key: "departmentID",
            label: "Department ID",
            required: true
        },
        {
            key: "departmentName",
            label: "Department name",
            required: true
        },
        {
            key: "schoolID",
            label: "Parent school",
            type: "select",
            optionsKey: "schools",
            required: true
        },
        {
            key: "departmentHeadID",
            label: "Department head user ID (optional)"
        }
    ],

    tableColumns: [
        {
            key: "departmentID",
            label: "Department ID"
        },
        {
            key: "departmentName",
            label: "Department name"
        },
        {
            key: "schoolID",
            label: "School ID"
        }
    ]
};

export const courseConfig = {
    singular: "Course",
    plural: "Courses",
    description: "Create and manage academic courses under their departments.",
    endpoint: "/course",
    createPath: "/addCourse",
    idKey: "courseID",
    nameKey: "courseName",

    lookups: [
        {
            key: "departments",
            endpoint: "/department",
            valueKey: "departmentID",
            labelKey: "departmentName"
        }
    ],

    fields: [
        {
            key: "courseID",
            label: "Course ID",
            required: true
        },
        {
            key: "courseName",
            label: "Course name",
            required: true
        },
        {
            key: "departmentID",
            label: "Parent department",
            type: "select",
            optionsKey: "departments",
            required: true
        },
        {
            key: "registrationCode",
            label: "Registration code",
            required: true,
            placeholder: "e.g. CT, IT or CN"
        }
    ],

    tableColumns: [
        {
            key: "courseID",
            label: "Course ID"
        },
        {
            key: "courseName",
            label: "Course name"
        },
        {
            key: "departmentID",
            label: "Department ID"
        },
        {
            key: "registrationCode",
            label: "Registration code"
        }
    ]
};