const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export const createActivity = (data) => 
  apiRequest("/actividades", { method: "POST", body: JSON.stringify(data) });

export const joinActivity = (activityId) => 
  apiRequest(`/actividades/${activityId}/inscripcion`, { method: "POST" });

export const cloneActivity = (activityId, data) => 
  apiRequest(`/actividades/${activityId}/clonar`, { method: "POST", body: JSON.stringify(data) });

export const searchActivities = (params) => {
  const query = new URLSearchParams(params); // Convierte {texto: "yoga"} a "?texto=yoga"
  return apiRequest(`/actividades/buscar?${query.toString()}`);
};

export const getActivityDetail = (activityId) => apiRequest(`/actividades/${activityId}`);

export const createComment = (activityId, data) => 
  apiRequest(`/actividades/${activityId}/comentarios`, { method: "POST", body: JSON.stringify(data) });

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Error HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getHealth = () => apiRequest("/health");
export const getAvailableSpots = (activityId) => apiRequest(`/actividades/${activityId}`);
export const getLeaderboard = (type, category, date) => {
  const query = new URLSearchParams({ categoria: category });
  if (date) query.set("fecha", date);
  return apiRequest(`/leaderboard/${type}?${query}`);
};

export const registerUser = (data) =>
  apiRequest("/auth/register", { method: "POST", body: JSON.stringify(data) });

export const loginUser = (data) =>
  apiRequest("/auth/login", { method: "POST", body: JSON.stringify(data) });

export const logoutUser = () =>
  apiRequest("/auth/logout", { method: "POST" });

export const getProfile = () => apiRequest("/profile");

export const updateProfile = (data) =>
  apiRequest("/profile", { method: "PATCH", body: JSON.stringify(data) });

export const getHistory = ({ from, to } = {}) => {
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiRequest(`/history${suffix}`);
};