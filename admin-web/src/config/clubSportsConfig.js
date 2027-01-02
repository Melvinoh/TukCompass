const createClubSportsConfig = (singular) => ({
  singular,
  plural: `${singular}s`,
  endpoint: "/clubSports/admin",
  type: singular.toLowerCase() === "club" ? "clubs" : "sports",
  idKey: "clubSportsID",
  nameKey: "name",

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
          fullWidth: true,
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
      fullWidth: true,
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

  tableColumns: [
  {
    key: "profileURL",
    label: "Profile",
    renderKey: "profile",
    width: "90px",
  },
  {
    key: "name",
    label: "Name",
  },
  {
    key: "patron",
    label: "Patron",
  },
  {
    key: "memberCount",
    label: "Members",
  },
  {
    key: "description",
    label: "Description",
  },
  {
    key: "actions",
    label: "Actions",
    renderKey: "actions",
  },
  {
    key: "coverURL",
    label: "Cover image",
    renderKey: "cover",
    width: "120px",
  },
],
});

export const clubSportsConfig = {
  clubs: createClubSportsConfig("Club"),
  sports: createClubSportsConfig("Sport"),
};

export default clubSportsConfig;