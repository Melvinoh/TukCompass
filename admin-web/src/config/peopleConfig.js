export const peopleConfig = {
  endpoint: "/registration/people",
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
      description: "Register and manage student accounts and class placements.",
      createLabel: "Register student",
      bulkLabel: "Bulk register students",
    },

    lecturer: {
      title: "Lecturers",
      singular: "Lecturer",
      description: "Register and manage lecturers and their departments.",
      createLabel: "Register lecturer",
      bulkLabel: "Bulk register lecturers",
    },

    admin: {
      title: "Administrators",
      singular: "Administrator",
      description: "Create and manage administrator accounts.",
      createLabel: "Register administrator",
      bulkLabel: "Bulk register administrators",
    },
  },

  tableColumns: [
    { key: "userID", label: "Account ID" },
    { key: "fullName", label: "Full name" },
    { key: "email", label: "Email address" },
    { key: "status", label: "Status" },
  ],
};
