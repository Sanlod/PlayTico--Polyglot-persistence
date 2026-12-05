import { apiRequest } from "./api.js";

export const getAdminUsers = () => apiRequest("/admin/users");

export const promoteAdminUser = (userId) =>
  apiRequest(`/admin/users/${userId}/promote`, {
    method: "PATCH",
  });

export const suspendAdminUser = (userId) =>
  apiRequest(`/admin/users/${userId}/suspend`, {
    method: "PATCH",
  });

export const activateAdminUser = (userId) =>
  apiRequest(`/admin/users/${userId}/activate`, {
    method: "PATCH",
  });

export const getAdminActivities = () => apiRequest("/admin/activities");

export const deleteAdminActivity = (activityId) =>
  apiRequest(`/admin/activities/${activityId}`, {
    method: "DELETE",
  });

export const updateAdminCapacity = (activityId, capacity) =>
  apiRequest(`/admin/activities/${activityId}/capacity`, {
    method: "PATCH",
    body: JSON.stringify({ capacity }),
  });

export const getAdminAudit = (bucket) => {
  const query = bucket ? `?bucket=${encodeURIComponent(bucket)}` : "";
  return apiRequest(`/admin/audit${query}`);
};
