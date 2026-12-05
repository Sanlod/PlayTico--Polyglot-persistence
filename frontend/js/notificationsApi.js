import { apiRequest } from "./api.js";

export function getNotifications() {
  return apiRequest(
    "/notifications/notifications-list"
  );
}

export function markNotificationAsRead(createdAt) {
  return apiRequest(
    `/notifications/notifications-marked/${createdAt}`,
    {
      method: "PATCH"
    }
  );
}