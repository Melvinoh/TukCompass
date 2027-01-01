const createClubSportsConfig = (singular) => ({
  singular,
  plural: `${singular}s`,
  endpoint: "/clubSports/admin",

  sections: [
    {
      key: "details",
      title: "Basic information",
      description: `Enter the ${singular.toLowerCase()} details.`,
      fields: [
        {
          key: "name",
          label: `${singular} name`,
          type: "text",
          required: true,
          maxLength: 30,
        },
        {
          key: "patron",
          label: "Patron",
          type: "select",
          optionsKey: "patrons",
        },
        {
          key: "description",
          label: "Description",
          type: "textarea",
          rows: 4,
          maxLength: 1000,
        },
      ],
    },
    {
      key: "images",
      title: "Images",
      description:
        "Upload a profile image and a wider cover image. Each image must be 5 MB or smaller.",
      fields: [
        {
          key: "profile",
          label: "Profile image",
          type: "file",
          accept: "image/*",
          uploadKey: "profile",
          preview: true,
          maxSize: 5 * 1024 * 1024,
        },
        {
          key: "cover",
          label: "Cover image",
          type: "file",
          accept: "image/*",
          uploadKey: "cover",
          preview: true,
          maxSize: 5 * 1024 * 1024,
        },
      ],
    },
  ],

  fields: [
    {
      key: "name",
      label: `${singular} name`,
      type: "text",
      required: true,
      maxLength: 30,
    },
    {
      key: "patron",
      label: "Patron",
      type: "select",
      optionsKey: "patrons",
    },
    {
      key: "description",
      label: "Description",
      type: "textarea",
      rows: 4,
      maxLength: 1000,
    },
  ],

  uploads: [
    {
      key: "profile",
      label: "Profile image",
      accept: "image/*",
      maxSize: 5 * 1024 * 1024,
      preview: true,
    },
    {
      key: "cover",
      label: "Cover image",
      accept: "image/*",
      maxSize: 5 * 1024 * 1024,
      preview: true,
    },
  ],
});

export const clubSportsConfig = {
  clubs: createClubSportsConfig("Club"),
  sports: createClubSportsConfig("Sport"),
};

export default clubSportsConfig;