import { apiRequest } from "./api.js";

export function getConversations() {
  return apiRequest("/messages/conversations");
}

export function getMessages(userId) {
  return apiRequest(`/messages/${userId}`);
}

export function sendMessage(userId, message) {
  return apiRequest(`/messages/${userId}`, {
    method: "POST",
    body: JSON.stringify({
      message
    })
  });
}