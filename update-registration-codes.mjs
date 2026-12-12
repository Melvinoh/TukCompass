import fs from "node:fs";

function patch(path, replacements) {
  let source = fs.readFileSync(path, "utf8");

  for (const [before, after, label] of replacements) {
    if (!source.includes(before)) {
      throw new Error(`Could not find "${label}" in ${path}. No safe replacement made.`);
    }
    source = source.replace(before, after);
  }

  fs.writeFileSync(path, source);
  console.log(`Updated: ${path}`);
}

// FACULTY CONTROLLER
patch("backend_API/controllers/academics/facultyController.js", [
  [
    "const { facultyID, facultyName, deanID } = req.body;",
    "const { facultyID, facultyName, registrationPrefix, deanID } = req.body;",
    "faculty create fields"
  ],
  [
    `        !facultyName.trim()
    ) {`,
    `        !facultyName.trim() ||
        typeof registrationPrefix !== "string" ||
        !/^[A-Z]{1,3}$/.test(registrationPrefix.trim().toUpperCase())
    ) {`,
    "faculty validation"
  ],
  [
    `"Faculty ID and faculty name are required."`,
    `"Faculty ID, faculty name and a valid registration prefix (1–3 letters) are required."`,
    "faculty validation message"
  ],
  [
    `            facultyName: facultyName.trim(),
            deanID: deanID?.trim() || null`,
    `            facultyName: facultyName.trim(),
            registrationPrefix: registrationPrefix.trim().toUpperCase(),
            deanID: deanID?.trim() || null`,
    "faculty create data"
  ],
  [
    `{ facultyName: { [Op.like]: \`%\${req.query.search.trim()}%\` } }`,
    `{ facultyName: { [Op.like]: \`%\${req.query.search.trim()}%\` } },
                { registrationPrefix: { [Op.like]: \`%\${req.query.search.trim()}%\` } }`,
    "faculty search"
  ],
  [
    `        facultyName === undefined &&
        deanID === undefined`,
    `        facultyName === undefined &&
        registrationPrefix === undefined &&
        deanID === undefined`,
    "faculty update guard"
  ],
  [
    `"Provide facultyName or deanID to update."`,
    `"Provide facultyName, registrationPrefix or deanID to update."`,
    "faculty update message"
  ],
  [
    `    if (
        deanID !== undefined &&
        deanID !== null &&`,
    `    if (
        registrationPrefix !== undefined &&
        (typeof registrationPrefix !== "string" ||
         !/^[A-Z]{1,3}$/.test(registrationPrefix.trim().toUpperCase()))
    ) {
        return res.status(400).json({
            success: false,
            message: "Registration prefix must contain 1–3 letters."
        });
    }

    if (
        deanID !== undefined &&
        deanID !== null &&`,
    "faculty update validation"
  ],
  [
    `        if (facultyName !== undefined) {
            changes.facultyName = facultyName.trim();
        }

        if (deanID !== undefined) {`,
    `        if (facultyName !== undefined) {
            changes.facultyName = facultyName.trim();
        }

        if (registrationPrefix !== undefined) {
            changes.registrationPrefix = registrationPrefix.trim().toUpperCase();
        }

        if (deanID !== undefined) {`,
    "faculty update data"
  ]
]);

// SCHOOL CONTROLLER
patch("backend_API/controllers/academics/schoolContoller.js", [
  [
    "const { schoolID, schoolName, facultyID, schoolHeadID } = req.body;",
    "const { schoolID, schoolName, facultyID, registrationPrefix, schoolHeadID } = req.body;",
    "school create fields"
  ],
  [
    `        typeof facultyID !== "string" || !facultyID.trim()
    ) {`,
    `        typeof facultyID !== "string" || !facultyID.trim() ||
        typeof registrationPrefix !== "string" ||
        !/^[A-Z]{1,3}$/.test(registrationPrefix.trim().toUpperCase())
    ) {`,
    "school validation"
  ],
  [
    `"School ID, school name and faculty ID are required."`,
    `"School ID, school name, faculty and a valid registration prefix (1–3 letters) are required."`,
    "school validation message"
  ],
  [
    `            schoolName: schoolName.trim(),
            facultyID: facultyID.trim(),
            schoolHeadID: schoolHeadID?.trim() || null`,
    `            schoolName: schoolName.trim(),
            facultyID: facultyID.trim().toUpperCase(),
            registrationPrefix: registrationPrefix.trim().toUpperCase(),
            schoolHeadID: schoolHeadID?.trim() || null`,
    "school create data"
  ],
  [
    `{ schoolName: { [Op.like]: \`%\${req.query.search.trim()}%\` } }`,
    `{ schoolName: { [Op.like]: \`%\${req.query.search.trim()}%\` } },
                { registrationPrefix: { [Op.like]: \`%\${req.query.search.trim()}%\` } }`,
    "school search"
  ],
  [
    `        schoolHeadID === undefined
    ) {`,
    `        registrationPrefix === undefined &&
        schoolHeadID === undefined
    ) {`,
    "school update guard"
  ],
  [
    `"Provide schoolName, facultyID or schoolHeadID to update."`,
    `"Provide schoolName, facultyID, registrationPrefix or schoolHeadID to update."`,
    "school update message"
  ],
  [
    `    try {
        const school = await School.findByPk(req.params.schoolID);`,
    `    if (
        registrationPrefix !== undefined &&
        (typeof registrationPrefix !== "string" ||
         !/^[A-Z]{1,3}$/.test(registrationPrefix.trim().toUpperCase()))
    ) {
        return res.status(400).json({
            success: false,
            message: "Registration prefix must contain 1–3 letters."
        });
    }

    try {
        const school = await School.findByPk(req.params.schoolID);`,
    "school update validation insertion"
  ],
  [
    `        if (facultyID !== undefined) changes.facultyID = facultyID.trim();
        if (schoolHeadID !== undefined) {`,
    `        if (facultyID !== undefined) changes.facultyID = facultyID.trim().toUpperCase();
        if (registrationPrefix !== undefined) {
            changes.registrationPrefix = registrationPrefix.trim().toUpperCase();
        }
        if (schoolHeadID !== undefined) {`,
    "school update data"
  ]
]);

// BULK FACULTY AND SCHOOL CREATION
patch("backend_API/controllers/academics/bulkAcademicController.js", [
  [
    `    "facultyID",
    "facultyName",
  ]);`,
    `    "facultyID",
    "facultyName",
    "registrationPrefix",
  ]);`,
    "bulk faculty required fields"
  ],
  [
    `        facultyName: clean(item.facultyName),
        deanID: clean(item.deanID).toUpperCase() || null,`,
    `        facultyName: clean(item.facultyName),
        registrationPrefix: clean(item.registrationPrefix).toUpperCase(),
        deanID: clean(item.deanID).toUpperCase() || null,`,
    "bulk faculty data"
  ],
  [
    `    "schoolName",
    "facultyID",
  ]);`,
    `    "schoolName",
    "facultyID",
    "registrationPrefix",
  ]);`,
    "bulk school required fields"
  ],
  [
    `        schoolName: clean(item.schoolName),
        facultyID: clean(item.facultyID).toUpperCase(),
        schoolHeadID: clean(item.schoolHeadID).toUpperCase() || null,`,
    `        schoolName: clean(item.schoolName),
        facultyID: clean(item.facultyID).toUpperCase(),
        registrationPrefix: clean(item.registrationPrefix).toUpperCase(),
        schoolHeadID: clean(item.schoolHeadID).toUpperCase() || null,`,
    "bulk school data"
  ]
]);

// COURSE CONTROLLER
patch("backend_API/controllers/academics/courseController.js", [
  [
    `  const departmentID = normalizeID(req.body.departmentID);

  if (!courseID || !courseName || !departmentID) {`,
    `  const departmentID = normalizeID(req.body.departmentID);
  const registrationCode = clean(req.body.registrationCode).toUpperCase();

  if (!courseID || !courseName || !departmentID || !/^[A-Z]{1,3}$/.test(registrationCode)) {`,
    "course create validation"
  ],
  [
    `"Course ID, course name and department are required."`,
    `"Course ID, course name, department and a valid registration code (1–3 letters) are required."`,
    "course validation message"
  ],
  [
    `      courseName,
      departmentID,
    });`,
    `      courseName,
      departmentID,
      registrationCode,
    });`,
    "course create data"
  ],
  [
    `    const departmentID = normalizeID(item.departmentID);

    if (!courseID || !courseName || !departmentID) {`,
    `    const departmentID = normalizeID(item.departmentID);
    const registrationCode = clean(item.registrationCode).toUpperCase();

    if (!courseID || !courseName || !departmentID || !/^[A-Z]{1,3}$/.test(registrationCode)) {`,
    "bulk course validation"
  ],
  [
    `"Record \${index + 1}: course ID, course name and department are required."`,
    `"Record \${index + 1}: course ID, course name, department and a valid registration code (1–3 letters) are required."`,
    "bulk course validation message"
  ],
  [
    `      courseName,
      departmentID,
    });
  }

  try {
    const created = await sequelize.transaction`,
    `      courseName,
      departmentID,
      registrationCode,
    });
  }

  try {
    const created = await sequelize.transaction`,
    "bulk course row"
  ],
  [
    `{ courseName: { [Op.like]: \`%\${search}%\` } },`,
    `{ courseName: { [Op.like]: \`%\${search}%\` } },
        { registrationCode: { [Op.like]: \`%\${search}%\` } },`,
    "course search"
  ],
  [
    `  const { courseName, departmentID } = req.body;

  if (courseName === undefined && departmentID === undefined) {`,
    `  const { courseName, departmentID, registrationCode } = req.body;

  if (courseName === undefined && departmentID === undefined && registrationCode === undefined) {`,
    "course update fields"
  ],
  [
    `"Provide courseName or departmentID to update."`,
    `"Provide courseName, departmentID or registrationCode to update."`,
    "course update message"
  ],
  [
    `  try {
    const course = await Course.findByPk(req.params.courseID);`,
    `  if (
    registrationCode !== undefined &&
    (typeof registrationCode !== "string" ||
     !/^[A-Z]{1,3}$/.test(registrationCode.trim().toUpperCase()))
  ) {
    return res.status(400).json({
      success: false,
      message: "Registration code must contain 1–3 letters.",
    });
  }

  try {
    const course = await Course.findByPk(req.params.courseID);`,
    "course update validation insertion"
  ],
  [
    `    if (courseName !== undefined) {
      changes.courseName = courseName.trim();
    }

    if (departmentID !== undefined) {`,
    `    if (courseName !== undefined) {
      changes.courseName = courseName.trim();
    }

    if (registrationCode !== undefined) {
      changes.registrationCode = registrationCode.trim().toUpperCase();
    }

    if (departmentID !== undefined) {`,
    "course update data"
  ]
]);

// FRONTEND CONFIGURATION
patch("admin-web/src/config/academicConfig.js", [
  [
    `      label: "Faculty name",
      required: true,
    },
    {
      key: "deanID",`,
    `      label: "Faculty name",
      required: true,
    },
    {
      key: "registrationPrefix",
      label: "Registration prefix (e.g. E or S)",
      required: true,
    },
    {
      key: "deanID",`,
    "faculty form field"
  ],
  [
    `    { key: "facultyName", label: "Faculty name" },
    { key: "deanID", label: "Dean ID" },`,
    `    { key: "facultyName", label: "Faculty name" },
    { key: "registrationPrefix", label: "Registration prefix" },
    { key: "deanID", label: "Dean ID" },`,
    "faculty table column"
  ],
  [
    `      label: "Parent faculty",
      type: "select",
      optionsKey: "faculties",
      required: true,
    },
    {
      key: "schoolHeadID",`,
    `      label: "Parent faculty",
      type: "select",
      optionsKey: "faculties",
      required: true,
    },
    {
      key: "registrationPrefix",
      label: "Registration prefix (e.g. C)",
      required: true,
    },
    {
      key: "schoolHeadID",`,
    "school form field"
  ],
  [
    `    { key: "schoolName", label: "School name" },
    { key: "facultyID", label: "Faculty ID" },`,
    `    { key: "schoolName", label: "School name" },
    { key: "registrationPrefix", label: "Registration prefix" },
    { key: "facultyID", label: "Faculty ID" },`,
    "school table column"
  ],
  [
    `      label: "Parent department",
      type: "select",
      optionsKey: "departments",
      required: true,
    },
  ],

  tableColumns: [
    { key: "courseID", label: "Course ID" },
    { key: "courseName", label: "Course name" },
    { key: "departmentID", label: "Department ID" },`,
    `      label: "Parent department",
      type: "select",
      optionsKey: "departments",
      required: true,
    },
    {
      key: "registrationCode",
      label: "Course registration code (e.g. CT, IT, CN)",
      required: true,
    },
  ],

  tableColumns: [
    { key: "courseID", label: "Course ID" },
    { key: "courseName", label: "Course name" },
    { key: "registrationCode", label: "Registration code" },
    { key: "departmentID", label: "Department ID" },`,
    "course form and table fields"
  ]
]);

console.log("\nAll registration-code updates completed.");
