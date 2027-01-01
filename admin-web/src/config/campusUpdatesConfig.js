const audienceOptions = [
  { value: "all", label: "Everyone" },
  { value: "students", label: "Students" },
  { value: "lecturers", label: "Lecturers" },
];

const eventActionsColumn = {
  key: "actions",
  label: "Actions",
  renderKey: "actions",
};

const announcementActionsColumn = {
  key: "actions",
  label: "Actions",
  renderKey: "actions",
};

export const eventConfig = {
  kind: "event",
  singular: "Event",
  plural: "Events",
  eyebrow: "CAMPUS LIFE",
  description:
    "Plan, publish and manage activities happening across campus.",

  endpoint: "/events",
  listPath: "/getEvents",
  createPath: "/createEvent",
  updatePath: "/updateEvent",
  deletePath: "/deleteEvent",

  idKey: "eventID",
  nameKey: "title",
  listKey: "events",

  uploadField: "image",

  sections: [
    {
      key: "details",
      title: "Basic information",
      description: "Enter the event details.",
      fields: [
        {
          key: "title",
          label: "Event title",
          type: "text",
          required: true,
        },
        {
          key: "date",
          label: "Event date",
          type: "date",
          required: true,
        },
        {
          key: "time",
          label: "Event time",
          type: "time",
          required: true,
        },
        {
          key: "location",
          label: "Location",
          type: "text",
          required: true,
        },
        {
          key: "expireyDate",
          label: "Expiry date",
          type: "date",
        },
        {
          key: "targetGroup",
          label: "Target audience",
          type: "select",
          required: true,
          options: audienceOptions,
        },
        {
          key: "description",
          label: "Event description",
          type: "textarea",
          rows: 5,
          fullWidth: true,
        },
      ],
    },
    {
      key: "attachment",
      title: "Event attachment",
      description:
        "Add an event poster or supporting document.",
      fields: [
        {
          key: "attachment",
          label: "Event poster or attachment",
          type: "file",
          accept: "image/*,.pdf,.doc,.docx",
          uploadKey: "image",
          preview: true,
        },
      ],
    },
  ],

  fields: [
    {
      key: "title",
      label: "Event title",
      type: "text",
      required: true,
    },
    {
      key: "date",
      label: "Event date",
      type: "date",
      required: true,
    },
    {
      key: "time",
      label: "Event time",
      type: "time",
      required: true,
    },
    {
      key: "location",
      label: "Location",
      type: "text",
      required: true,
    },
    {
      key: "expireyDate",
      label: "Expiry date",
      type: "date",
    },
    {
      key: "targetGroup",
      label: "Target audience",
      type: "select",
      required: true,
      options: audienceOptions,
    },
    {
      key: "description",
      label: "Event description",
      type: "textarea",
      rows: 5,
      fullWidth: true,
    },
  ],

  descriptionField: {
    key: "description",
    label: "Event description",
    required: false,
  },

  attachmentLabel: "Event poster or attachment",
  attachmentAccept: "image/*,.pdf,.doc,.docx",

  tableColumns: [
    { key: "title", label: "Event" },
    { key: "date", label: "Date" },
    { key: "time", label: "Time" },
    { key: "location", label: "Location" },
    { key: "targetGroup", label: "Audience" },
    eventActionsColumn,
  ],
};

export const announcementConfig = {
  kind: "announcement",
  singular: "Announcement",
  plural: "Announcements",
  eyebrow: "CAMPUS COMMUNICATION",
  description:
    "Keep students and staff informed with important campus updates.",

  endpoint: "/announcment",
  listPath: "/getAnnouncments",
  createPath: "/createAnnouncment",
  updatePath: "/updateAnnouncment",
  deletePath: "/deleteAnnouncment",

  idKey: "announcmentID",
  nameKey: "title",
  listKey: "announcements",

  uploadField: "file",

  lookups: [
    {
      key: "schools",
      endpoint: "/school",
      valueKey: "schoolID",
      labelKey: "schoolName",
    },
  ],

  sections: [
    {
      key: "details",
      title: "Basic information",
      description: "Enter the announcement details.",
      fields: [
        {
          key: "title",
          label: "Announcement title",
          type: "text",
          required: true,
        },
        {
          key: "targetGroup",
          label: "Target audience",
          type: "select",
          required: true,
          options: audienceOptions,
        },
        {
          key: "schoolID",
          label: "School (optional)",
          type: "select",
          optionsKey: "schools",
        },
        {
          key: "message",
          label: "Announcement message",
          type: "textarea",
          required: true,
          rows: 6,
          fullWidth: true,
        },
      ],
    },
    {
      key: "attachment",
      title: "Announcement attachment",
      description:
        "Attach a supporting image or document if needed.",
      fields: [
        {
          key: "attachment",
          label: "Announcement attachment",
          type: "file",
          accept: "image/*,.pdf,.doc,.docx",
          uploadKey: "file",
          preview: true,
        },
      ],
    },
  ],

  fields: [
    {
      key: "title",
      label: "Announcement title",
      type: "text",
      required: true,
    },
    {
      key: "targetGroup",
      label: "Target audience",
      type: "select",
      required: true,
      options: audienceOptions,
    },
    {
      key: "schoolID",
      label: "School (optional)",
      type: "select",
      optionsKey: "schools",
    },
    {
      key: "message",
      label: "Announcement message",
      type: "textarea",
      required: true,
      rows: 6,
      fullWidth: true,
    },
  ],

  descriptionField: {
    key: "message",
    label: "Announcement message",
    required: true,
  },

  attachmentLabel: "Announcement attachment",
  attachmentAccept: "image/*,.pdf,.doc,.docx",

  tableColumns: [
    { key: "title", label: "Announcement" },
    { key: "targetGroup", label: "Audience" },
    { key: "schoolName", label: "School" },
    { key: "createdAt", label: "Published" },
    announcementActionsColumn,
  ],
};