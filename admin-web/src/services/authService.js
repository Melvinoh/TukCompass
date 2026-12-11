import api from "./api";

const TOKEN_KEY = "tukcompass_admin_token";
const USER_KEY = "tukcompass_admin_user";

export const loginAdmin = async (userID, password) => {
  const response = await api.post("/auth/login", {
    userID: userID.trim().toUpperCase(),
    password,
  });

  const { token, user, role } = response.data;

  if (!token) {
    throw new Error("The server did not return an authentication token.");
  }

  if (role !== "admin") {
    throw new Error("This account does not have administrator access.");
  }

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));

  return response.data;
};

export const registerAdmin = async (formData) => {
  const response = await api.post("/registration/signup", {
    fname: formData.fname.trim(),
    sname: formData.sname.trim(),
    email: formData.email.trim(),
    userID: formData.userID.trim().toUpperCase(),
    password: formData.password,
    role: "admin",
    adminInviteCode: formData.adminInviteCode,
  });

  return response.data;
};

export const logoutAdmin = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const getAdminToken = () =>
  localStorage.getItem(TOKEN_KEY);

export const getAdminUser = () => {
  try {
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

export const isAdminLoggedIn = () => {
  const user = getAdminUser();

  return Boolean(
    getAdminToken() && user && user.role === "admin"
  );
};
