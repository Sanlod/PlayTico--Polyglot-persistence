import { apiRequest } from "./api.js";

export function getSocialFeed() {
  return apiRequest("/social/feed");
}

export function getActivitySuggestions() {
  return apiRequest("/social/activity-suggestions");
}

export function getFollowingUsers() {
  return apiRequest("/social/following");
}

export function getUserSuggestions() {
  return apiRequest("/social/user-suggestions");
}

export function followUser(userId) {
  return apiRequest(`/social/follow/${userId}`, {
    method: "POST",
  });
}

export function unfollowUser(userId) {
  return apiRequest(`/social/follow/${userId}`, {
    method: "DELETE",
  });
}

export function getCategoryPreferences() {
  return apiRequest("/social/categories");
}

export function likeCategory(category) {
  return apiRequest(`/social/categories/${encodeURIComponent(category)}/like`, {
    method: "POST",
  });
}

export function unlikeCategory(category) {
  return apiRequest(`/social/categories/${encodeURIComponent(category)}/like`, {
    method: "DELETE",
  });
}

export function createFeedEvent(activityId, eventType) {
  return apiRequest("/social/feed-event", {
    method: "POST",
    body: JSON.stringify({
      activityId,
      eventType,
    }),
  });
}

export function userSearch(text) {
  return apiRequest(`/social/users/search?texto=${encodeURIComponent(text)}`);
}
