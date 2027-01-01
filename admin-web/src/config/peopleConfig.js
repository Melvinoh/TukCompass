const personalFields = [
  {
    key: "fname",
    label: "First name",
    type: "text",
    required: true,
    maxLength: 15,
    autoComplete: "given-name",
  },
  {
    key: "sname",
    label: "Surname",
    type: "text",
    required: true,
    maxLength: 15,
    autoComplete: "family-name",
  },
  {
    key: "email",
    label: "Email address",
    type: "email",
    required: true,
    maxLength: 30,
    autoComplete: "email",
  },
  {
    key: "mobile",
    label: "Mobile number (optional)",
    type: "tel",
    autoComplete: "tel",
  },
];

const passwordFields = [
  {
    key: "password",
    label: "Password",
    type: "password",
    required: true,
    minLength: 8,
    autoComplete: "new-password",
  },
  {
    key: "confirmPassword",
    label: "Confirm password",
    type: "password",
    required: true,
    autoComplete: "new-password",
  },
];

const studentPlacementFields = [
  {
    key: "schoolID",
    label: "School",
    type: "select",
    optionsKey: "schools",
    required: true,
    changeHandler: "school",
  },
  {
    key: "courseID",
    label: "Course",
    type: "select",
    optionsKey: "courses",
    required: true,
    changeHandler: "course",
    disabledWhen: "schoolMissing",
  },
  {
    key: "classID",
    label: "Existing class",
    type: "select",
    optionsKey: "classes",
    required: true,
    disabledWhen: "courseMissing",
  },
];

const lecturerFields = [
  {
    key: "userID",
    label: "Lecturer ID (e.g. LCCI/00086)",
    type: "text",
    required: true,
    autoComplete: "off",
    transform: "uppercase",
  },
  {
    key: "schoolID",
    label: "Primary school",
    type: "select",
    optionsKey: "schools",
    required: true,
    changeHandler: "school",
  },
];

const administratorFields = [
  {
    key: "userID",
    label: "Administrator ID (e.g. ACCI/00045)",
    type: "text",
    required: true,
    autoComplete: "off",
    transform: "uppercase",
  },
];

const makeSections = (role) => {
  const sections = [
    {
      key: "personal",
      title: "Personal information",
      description: "Enter the basic account details.",
      fields: personalFields,
    },
  ];

  if (role === "student") {
    sections.push({
      key: "placement",
      title: "Student academic placement",
      description: "Select the school, course and existing class.",
      fields: studentPlacementFields,
      note:
        "The registration number is generated automatically. " +
        "The enrolment year is taken from the selected class.",
    });
  }

  if (role === "lecturer") {
    sections.push({
      key: "lecturer",
      title: "Lecturer information",
      description:
        "Provide the lecturer ID and select their primary school.",
      fields: lecturerFields,
      note:
        "The lecturer will be registered under the selected school's ownership.",
    });
  }

  if (role === "admin") {
    sections.push({
      key: "administrator",
      title: "Administrator information",
      description: "Provide the administrator's account ID.",
      fields: administratorFields,
    });
  }

  sections.push({
    key: "security",
    title: "Account security",
    description: "Set the initial password for this account.",
    fields: passwordFields,
  });

  return sections;
};

const makeEditSections = (role) => {
  const sections = [
    {
      key: "personal",
      title: "Personal information",
      description: "Update the account's personal details.",
      fields: personalFields,
    },
  ];

  // Account IDs and academic ownership are not edited here.
  // This preserves the existing edit behaviour.

  return sections;
};

const makeRoleConfig = ({
  title,
  singular,
  description,
  createLabel,
  bulkLabel,
  role,
}) => ({
  title,
  singular,
  description,
  createLabel,
  bulkLabel,

  sections: makeSections(role),
  editSections: makeEditSections(role),

  // Bulk registration has its own dynamic rows and CSV workflow.
  // Its controls remain in PeopleManager while the shared form
  // provides the outer layout.
  bulkSections: [],
});

export const peopleConfig = {
  endpoint: "/registration/users",
  createEndpoint: "/registration/admin-create",
  bulkEndpoint: "/registration/admin-create/bulk",

  pageSize: 20,
  maxBulkRows: 100,

  options: {
    schools: "/registration/options/schools",
    departments: "/registration/options/departments",
    courses: "/registration/options/courses",
    classes: "/registration/options/classes",
  },

  roles: {
    student: makeRoleConfig({
      role: "student",
      title: "Students",
      singular: "Student",
      description:
        "Register and manage student accounts and class placements.",
      createLabel: "Register student",
      bulkLabel: "Bulk register students",
    }),

    lecturer: makeRoleConfig({
      role: "lecturer",
      title: "Lecturers",
      singular: "Lecturer",
      description:
        "Register and manage lecturers and their primary school ownership.",
      createLabel: "Register lecturer",
      bulkLabel: "Bulk register lecturers",
    }),

    admin: makeRoleConfig({
      role: "admin",
      title: "Administrators",
      singular: "Administrator",
      description: "Create and manage administrator accounts.",
      createLabel: "Register administrator",
      bulkLabel: "Bulk register administrators",
    }),
  },

  table: {
    rowKey: "userID",

    columns: [
      {
        key: "userID",
        label: "Account ID",
        renderKey: "accountId",
      },
      {
        key: "fullName",
        label: "Full name",
        renderKey: "fullName",
      },
      {
        key: "email",
        label: "Email address",
        renderKey: "email",
      },
      {
        key: "status",
        label: "Status",
        renderKey: "status",
      },
      {
        key: "actions",
        label: "Actions",
        renderKey: "actions",
      },
    ],
  },

  filters: {
    search: {
      label: "Search people",
      placeholder: "Search by name, ID or email...",
    },

    student: {
      school: {
        key: "schoolID",
        label: "Filter by school",
        type: "select",
        optionsKey: "schools",
      },

      course: {
        key: "courseID",
        label: "Filter by course",
        type: "chips",
        optionsKey: "courses",
        allLabel: "All courses",
      },
    },
  },

  csv: {
    maxRows: 100,
    acceptedTypes: [".csv", "text/csv"],
  },
};
