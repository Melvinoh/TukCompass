export const eventConfig = {
    kind: "event",
    singular: "Event",
    plural: "Events",
    eyebrow: "CAMPUS LIFE",
    description: "Plan, publish and manage activities happening across campus.",
    endpoint: "/events",
    listPath: "/getEvents",
    createPath: "/createEvent",
    updatePath: "/updateEvent",
    deletePath: "/deleteEvent",
    idKey: "eventID",
    nameKey: "title",
    listKey: "events",
    uploadField: "image",

    fields: [
        { key: "title", label: "Event title", type: "text", required: true },
        { key: "date", label: "Event date", type: "date", required: true },
        { key: "time", label: "Event time", type: "time", required: true },
        { key: "location", label: "Location", type: "text", required: true },
        { key: "expireyDate", label: "Expiry date", type: "date" },
        {
            key: "targetGroup",
            label: "Target audience",
            type: "select",
            required: true,
            options: [
                { value: "all", label: "Everyone" },
                { value: "students", label: "Students" },
                { value: "lecturers", label: "Lecturers" }
            ]
        }
    ],

    descriptionField: {
        key: "description",
        label: "Event description",
        required: false
    },

    attachmentLabel: "Event poster or attachment",
    attachmentAccept: "image/*,.pdf,.doc,.docx"
};

export const announcementConfig = {
    kind: "announcement",
    singular: "Announcement",
    plural: "Announcements",
    eyebrow: "CAMPUS COMMUNICATION",
    description: "Keep students and staff informed with important campus updates.",
    endpoint: "/announcment",
    listPath: "/getAnnouncments",
    createPath: "/createAnnouncment",
    updatePath: "/updateAnnouncment",
    deletePath: "/deleteAnnouncment",
    idKey: "announcmentID",
    nameKey: "title",
    listKey: "announcements",
    uploadField: "file",

    fields: [
        { key: "title", label: "Announcement title", type: "text", required: true },
        {
            key: "targetGroup",
            label: "Target audience",
            type: "select",
            required: true,
            options: [
                { value: "all", label: "Everyone" },
                { value: "students", label: "Students" },
                { value: "lecturers", label: "Lecturers" }
            ]
        },
        {
            key: "schoolID",
            label: "School (optional)",
            type: "select",
            optionsKey: "schools"
        }
    ],

    lookups: [
        {
            key: "schools",
            endpoint: "/school",
            valueKey: "schoolID",
            labelKey: "schoolName"
        }
    ],

    descriptionField: {
        key: "message",
        label: "Announcement message",
        required: true
    },

    attachmentLabel: "Announcement attachment",
    attachmentAccept: "image/*,.pdf,.doc,.docx"
};
