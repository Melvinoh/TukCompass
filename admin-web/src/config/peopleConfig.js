export const peopleConfig = {
  endpoint: "/registration/users",
  createEndpoint: "/registration/admin-create",
  bulkEndpoint: "/registration/admin-create/bulk",
  pageSize: 20,

  options: {
    schools: "/registration/options/schools",
    departments: "/registration/options/departments",
    courses: "/registration/options/courses",
    classes: "/registration/options/classes",
  },

  roles: {
    student: {
      title: "Students",
      singular: "Student",
      description:
        "Register and manage student accounts and class placements.",
      createLabel: "Register student",
      bulkLabel: "Bulk register students",

      sections: [
        {
          key: "personal",
          title: "Personal information",
          description: "Enter the student's basic account details.",
          fields: [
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
          ],
        },
        {
          key: "placement",
          title: "Student academic placement",
          description:
            "Select the school, course and existing class.",
          fields: [
            {
              key: "schoolID",
              label: "School",
              type: "select",
              optionsKey: "schools",
              required: true,
            },
            {
              key: "courseID",
              label: "Course",
              type: "select",
              optionsKey: "courses",
              required: true,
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
          ],
          note:
            "The registration number is generated automatically. The enrolment year is taken from the selected class.",
        },
        {
          key: "security",
          title: "Account security",
          description: "Set the initial password for this account.",
          fields: [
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
          ],
        },
      ],
    },

    lecturer: {
      title: "Lecturers",
      singular: "Lecturer",
      description:
        "Register and manage lecturers and their primary school ownership.",
      createLabel: "Register lecturer",
      bulkLabel: "Bulk register lecturers",

      sections: [
        {
          key: "personal",
          title: "Personal information",
          description: "Enter the lecturer's basic account details.",
          fields: [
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
          ],
        },
        {
          key: "lecturer",
          title: "Lecturer information",
          description:
            "Provide the lecturer ID and select their primary school.",
          fields: [
            {
              key: "userID",
              label: "Lecturer ID (e.g. LCCI/00086)",
              type: "text",
              required: true,
              autoComplete: "off",
            },
            {
              key: "schoolID",
              label: "Primary school",
              type: "select",
              optionsKey: "schools",
              required: true,
            },
          ],
          note:
            "The lecturer will be registered under the selected school's ownership.",
        },
        {
          key: "security",
          title: "Account security",
          description: "Set the initial password for this account.",
          fields: [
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
          ],
        },
      ],
    },

    admin: {
      title: "Administrators",
      singular: "Administrator",
      description:
        "Create and manage administrator accounts.",
      createLabel: "Register administrator",
      bulkLabel: "Bulk register administrators",

      sections: [
        {
          key: "personal",
          title: "Personal information",
          description:
            "Enter the administrator's basic account details.",
          fields: [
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
          ],
        },
        {
          key: "administrator",
          title: "Administrator information",
          description:
            "Provide the administrator's account ID.",
          fields: [
            {
              key: "userID",
              label: "Administrator ID (e.g. ACCI/00045)",
              type: "text",
              required: true,
              autoComplete: "off",
            },
          ],
        },
        {
          key: "security",
          title: "Account security",
          description: "Set the initial password for this account.",
          fields: [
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
          ],
        },
      ],
    },
  },

  tableColumns: [
    { key: "userID", label: "Account ID" },
    { key: "fullName", label: "Full name" },
    { key: "email", label: "Email address" },
    { key: "status", label: "Status" },
  ],

  filters: {
    search: {
      label: "Search people",
      placeholder: "Search by name, ID or email...",
    },
    fields: [
      {
        key: "schoolID",
        label: "Filter by school",
        type: "select",
        optionsKey: "schools",
      },
      {
        key: "courseID",
        label: "Filter by course",
        type: "select",
        optionsKey: "courses",
        disabledWhen: "schoolMissing",
      },
    ],
  },
};