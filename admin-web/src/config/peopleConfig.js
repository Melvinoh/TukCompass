export const peopleConfig = {
  endpoint: "/registration/people",
  createEndpoint: "/registration/admin-create",

  options: {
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
    },
    lecturer: {
      title: "Lecturers",
      singular: "Lecturer",
      description: "Register and manage lecturers and their departments.",
      createLabel: "Register lecturer",
    },
    admin: {
      title: "Administrators",
      singular: "Administrator",
      description: "Create and manage administrator accounts.",
      createLabel: "Register administrator",
    },
  },

  tableColumns: [
    { key: "userID", label: "Account ID" },
    { key: "fullName", label: "Full name" },
    { key: "email", label: "Email address" },
    { key: "status", label: "Status" },
  ],
};
