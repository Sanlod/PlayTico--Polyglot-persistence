import { getConversations, getMessages, sendMessage } from "../messagesApi.js";

import { userSearch } from "../socialApi.js";

let selectedUserId = null;
let selectedUserName = null;
let selectedUserAvatar = null;

let draftMessage = "";

// Carga las conversaciones y permite seleccionar una de ellas.
async function loadConversations() {
  try {
    const data = await getConversations();

    const container = document.getElementById("conversation-list");

    if (!container) {
      console.error("No se encontró #conversation-list");
      return;
    }

    container.innerHTML = "";

    if (data.conversations.length === 0) {
      container.innerHTML = `
        <p class="muted">
          Aún no tenés conversaciones.
        </p>
      `;
      return;
    }

    for (const conversation of data.conversations) {
      const button = document.createElement("button");

      const avatar = conversation.other_avatar || "US";

      button.type = "button";
      button.className = "conversation";

      const displayName =
        conversation.other_name || conversation.other_username || "Usuario";

      const displayUsername = conversation.other_username
        ? `@${conversation.other_username}`
        : "";

      const avatarContent = conversation.other_avatar 
    ? `<img src="${conversation.other_avatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%;">` 
    : "US";

      button.innerHTML = `
        <span class="avatar">${avatarContent}</span>

        <span>
          <strong>${displayName}</strong>

          <small>
            ${displayUsername}
            ${
              conversation.last_message ? ` · ${conversation.last_message}` : ""
            }
          </small>
        </span>
      `;

      button.addEventListener("click", async () => {
        selectedUserId = conversation.other_user_id;

        selectedUserName = displayName;

        selectedUserAvatar = avatar;

        showChat();

        await loadMessages(selectedUserId);
      });

      container.appendChild(button);
    }
  } catch (error) {
    console.error("Error loading conversations:", error);
  }
}

// Muestra el panel de chat para la persona seleccionada.
function showChat() {
  const chatSection = document.getElementById("chat-section");

  if (chatSection) {
    chatSection.style.display = "";
  }
}

// Consulta y dibuja los mensajes intercambiados con un usuario.
async function loadMessages(userId) {
  try {
    const data = await getMessages(userId);

    const chatBody = document.getElementById("chat-body");

    const chatHeader = document.getElementById("chat-header");

    if (!chatBody || !chatHeader) {
      console.error("No se encontró el chat");
      return;
    }

    chatBody.innerHTML = "";

     const avatarContent = selectedUserAvatar
          ? `<img src="${selectedUserAvatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%;">` 
          : "US";

    chatHeader.innerHTML = `
      <span class="avatar">${avatarContent}</span>

      <div>
        <strong>${selectedUserName || userId}</strong>
        <small>Conversación</small>
      </div>
    `;

    // Cassandra devuelve primero los mensajes recientes.
    const messages = [...data.messages].reverse();

    for (const message of messages) {
      const bubble = document.createElement("div");

      bubble.className = "bubble";

      if (message.sender_id === data.currentUserId) {
        bubble.classList.add("sent");
      } else {
        bubble.classList.add("received");
      }

      bubble.textContent = message.message;

      chatBody.appendChild(bubble);
    }

    // Mostrar automáticamente el mensaje más reciente.
    chatBody.scrollTop = chatBody.scrollHeight;
  } catch (error) {
    console.error("Error loading messages:", error);
  }
}

// Conecta el buscador para iniciar una conversación nueva.
function setupUserSearch() {
  const searchInput = document.getElementById("conversation-search-input");

  const searchResults = document.getElementById("conversation-search-results");

  if (!searchInput || !searchResults) {
    console.error("No se encontró el buscador de usuarios");
    return;
  }

  searchInput.addEventListener("input", async () => {
    const texto = searchInput.value.trim();

    if (!texto) {
      searchResults.innerHTML = "";
      return;
    }

    try {
      const data = await userSearch(texto);

      searchResults.innerHTML = "";

      if (data.users.length === 0) {
        searchResults.innerHTML = `
          <p class="muted">
            No se encontraron usuarios.
          </p>
        `;

        return;
      }

      for (const user of data.users) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "conversation";

        const avatarContent = user.avatar 
          ? `<img src="${user.avatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%;">` 
          : "US";

        button.innerHTML = `
          <span class="avatar">${avatarContent}</span>

          <span>
            <strong>${user.name || user.username}</strong>
            <small>@${user.username}</small>
          </span>
        `;

        button.addEventListener("click", async () => {
          selectedUserId = user.id;

          selectedUserName = user.name || user.username;

          selectedUserAvatar = user.avatar;

          showChat();

          searchInput.value = "";
          searchResults.innerHTML = "";

          await loadMessages(selectedUserId);
        });

        searchResults.appendChild(button);
      }
    } catch (error) {
      console.error("Error searching users:", error);
    }
  });
}

// Envía el mensaje escrito a la conversación abierta.
function setupMessageForm() {
  const chatForm = document.getElementById("chat-form");

  const messageInput = document.getElementById("message-input");

  if (!chatForm || !messageInput) {
    console.error("No se encontró el formulario de mensajes");
    return;
  }

  // Guardar el texto mientras el usuario escribe
  messageInput.addEventListener("input", () => {
    draftMessage = messageInput.value;
  });

  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedUserId) {
      return;
    }

    // copia guardada
    const message = draftMessage.trim();

    console.log("Mensaje guardado:", message);

    if (!message) {
      return;
    }

    try {
      await sendMessage(selectedUserId, message);

      messageInput.value = "";
      draftMessage = "";

      await loadMessages(selectedUserId);

      await loadConversations();
    } catch (error) {
      console.error("Error sending message:", error);
    }
  });
}

// Inicia conversaciones, búsqueda, envío y actualización periódica.
export async function init() {
  setupUserSearch();
  setupMessageForm();

  await loadConversations();

  // Actualizar conversación abierta cada 5 segundos.
  setInterval(async () => {
    if (selectedUserId) {
      await loadMessages(selectedUserId);
    }
  }, 5000);
}
