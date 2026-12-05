import {
    getNotifications,
    markNotificationAsRead
} from "../notificationsApi.js";

const notificationList = document.getElementById("notification-list");

const markAllButton = document.getElementById("mark-all-read");

let notifications = [];

// Título según el tipo de notificación
function getNotificationTitle(type) {
  switch (type) {
    case "follow":
      return "Nuevo seguidor";

    case "message":
      return "Nuevo mensaje";

    case "activity_registered":
      return "Inscripción realizada";

    case "waitlist_joined":
      return "Lista de espera";

    case "waitlist_promoted":
      return "Se liberó un cupo";

    case "activity_reminder":
      return "Tu actividad comienza pronto";

    default:
      return "Notificación";
  }
}


// Ícono según el tipo
function getNotificationIcon(type) {
  switch (type) {
    case "follow":
      return "user-plus";

    case "message":
      return "message-circle";

    case "activity_registered":
      return "circle-check";

    case "waitlist_joined":
      return "clock";

    case "waitlist_promoted":
      return "badge-check";

    case "activity_reminder":
      return "alarm-clock";

    default:
      return "bell";
  }
}


// Mostrar las notificaciones
function renderNotifications() {
  notificationList.innerHTML = "";

  if (notifications.length === 0) {
    notificationList.innerHTML = `
      <p>No tenés notificaciones.</p>
    `;
    return;
  }

  for (const notification of notifications) {
    const article = document.createElement("article");

    article.className =
      notification.is_read
        ? "notification"
        : "notification unread";

    article.innerHTML = `
        <span class="notification-icon">
            <i data-lucide="${getNotificationIcon(notification.type)}"></i>
        </span>

        <div>
            <strong>
            ${getNotificationTitle(notification.type)}
            </strong>

            <p>${notification.message}</p>

            <small>
            ${notification.is_read ? "Leída" : "Nueva"}
            </small>
        </div>
    `;

    // Marcar individualmente como leída
    if (!notification.is_read) {
      article.addEventListener("click", async () => {
        try {
          await markNotificationAsRead(
            notification.created_at
          );

          notification.is_read = true;

          renderNotifications();

        } catch (error) {
          console.error(
            "Error marking notification as read:",
            error
          );
        }
      });
    }

    notificationList.appendChild(article);
  }
  lucide.createIcons();
}


// Cargar notificaciones
async function loadNotifications() {
  try {
    const data = await getNotifications();

    notifications = (data.notifications || []).filter(
    notification =>
        notification.type &&
        notification.message
    );

    renderNotifications();

  } catch (error) {
    console.error(
      "Error loading notifications:",
      error
    );

    notificationList.innerHTML = `
      <p>No se pudieron cargar las notificaciones.</p>
    `;
  }
}


// Marcar todas como leídas
markAllButton.addEventListener("click", async () => {
  try {
    const unreadNotifications =
      notifications.filter(
        notification => !notification.is_read
      );

    for (const notification of unreadNotifications) {
      await markNotificationAsRead(
        notification.created_at
      );

      notification.is_read = true;
    }

    renderNotifications();

  } catch (error) {
    console.error(
      "Error marking all notifications as read:",
      error
    );
  }
});


loadNotifications();