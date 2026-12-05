import {
  followUser,
  getActivitySuggestions,
  getCategoryPreferences,
  getFollowingUsers,
  getSocialFeed,
  getUserSuggestions,
  likeCategory,
  unfollowUser,
  unlikeCategory,
  userSearch,
} from "../socialApi.js";

// Muestra un mensaje cuando una sección no tiene resultados.
function showEmpty(container, message) {
  const text = document.createElement("p");
  text.className = "muted";
  text.textContent = message;
  container.replaceChildren(text);
}

// Calcula las iniciales que identifican a una persona.
function initials(user) {
  const value = user.name || user.username || "Usuario";

  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

// Crea una fila de usuario con su acción de seguir o dejar de seguir.
function createPerson(user, following, onToggle) {
  const person = document.createElement("div");
  person.className = "person";

  const avatar = document.createElement("span");
  avatar.className = "avatar";
  const avatarUrl = user.avatarUrl || user.avatar_url || user.avatar;

  if (avatarUrl) {
    avatar.innerHTML = `<img src="${avatarUrl}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
  } else {
    avatar.textContent = initials(user);
  }

  const details = document.createElement("div");
  const name = document.createElement("strong");
  const username = document.createElement("small");

  name.textContent = user.name || user.username || "Usuario";
  username.textContent = user.username ? `@${user.username}` : "";
  details.append(name, username);

  const button = document.createElement("button");
  button.type = "button";
  button.className = following ? "text-button danger" : "text-button";
  button.textContent = following ? "Dejar de seguir" : "Seguir";

  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = following ? "Dejando de seguir..." : "Siguiendo...";

    try {
      await onToggle();
    } catch (error) {
      console.error("Error updating followed user:", error);
      button.disabled = false;
      button.textContent = following ? "Dejar de seguir" : "Seguir";
    }
  });

  person.append(avatar, details, button);
  return person;
}

// Crea el enlace hacia el detalle de una actividad sugerida.
function activityLink(activity) {
  const link = document.createElement("a");
  const name = document.createElement("strong");

  link.href = `activity.html?id=${encodeURIComponent(activity._id)}`;
  name.textContent = `${activity.name || "Actividad"} →`;
  link.appendChild(name);

  return link;
}

// Carga las actividades recientes de las personas seguidas.
async function loadSocialFeed() {
  const container = document.getElementById("social-feed");

  if (!container) {
    return;
  }

  try {
    const data = await getSocialFeed();
    container.replaceChildren();

    if (data.feed.length === 0) {
      showEmpty(container, "Aún no hay actividad de las personas que seguís.");
      return;
    }

    for (const item of data.feed) {
      const article = document.createElement("article");
      article.className = "content-card feed-item";

      const person = document.createElement("div");
      person.className = "person";

      const avatar = document.createElement("span");
      avatar.className = "avatar";
      const avatarUrl = item.user?.avatarUrl || item.user?.avatar_url || item.user?.avatar;
      if (avatarUrl) {
        avatar.innerHTML = `<img src="${avatarUrl}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
      } else {
        avatar.textContent = initials(item.user || {});
      }

      const userDetails = document.createElement("div");
      const userName = document.createElement("strong");
      const username = document.createElement("small");

      userName.textContent =
        item.user?.name || item.user?.username || "Usuario";
      username.textContent = item.user?.username
        ? `@${item.user.username}`
        : "";
      userDetails.append(userName, username);
      person.append(avatar, userDetails);

      const eventText = document.createElement("p");
      const activityName = document.createElement("strong");
      const action =
        item.eventType === "registered" ? "Se inscribió en " : "Asistió a ";

      eventText.append(action);
      activityName.textContent = item.activity?.name || "Actividad";
      eventText.append(activityName, ".");

      const activity = document.createElement("div");
      activity.className = "feed-activity";

      const activityDetails = document.createElement("div");
      const activityTitle = document.createElement("strong");
      const category = document.createElement("small");

      activityTitle.textContent = item.activity?.name || "Actividad";
      category.textContent = item.activity?.category || "";
      activityDetails.append(activityTitle, category);
      activity.appendChild(activityDetails);

      article.append(person, eventText, activity);
      container.appendChild(article);
    }
  } catch (error) {
    console.error("Error loading social feed:", error);
    showEmpty(container, "No se pudo cargar la actividad de la comunidad.");
  }
}

// Carga recomendaciones basadas en categorías y conexiones.
async function loadActivitySuggestions() {
  const container = document.getElementById("activity-suggestions");

  if (!container) {
    return;
  }

  const heading = document.createElement("h2");
  heading.textContent = "Recomendado para vos";
  container.replaceChildren(heading);

  try {
    const data = await getActivitySuggestions();

    if (data.activities.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent =
        "Elegí categorías o seguí personas para recibir recomendaciones.";
      container.appendChild(empty);
      return;
    }

    for (const activity of data.activities) {
      const item = document.createElement("div");
      const reason = document.createElement("p");

      reason.className = "muted";
      reason.textContent = `Coincide con tus intereses en ${
        activity.category || "esta categoría"
      }.`;

      item.append(reason, activityLink(activity));
      container.appendChild(item);
    }
  } catch (error) {
    console.error("Error loading activity suggestions:", error);

    const message = document.createElement("p");
    message.className = "muted";
    message.textContent = "No se pudieron cargar las recomendaciones.";
    container.appendChild(message);
  }
}

// Actualiza seguidos y sugerencias después de un cambio.
async function refreshPeople() {
  await Promise.all([
    loadFollowingUsers(),
    loadUserSuggestions(),
    loadSocialFeed(),
    loadActivitySuggestions(),
  ]);

  const searchInput = document.getElementById("user-search-input");

  if (searchInput?.value.trim()) {
    await searchUsers();
  }
}

// Ejecuta la acción de seguir o dejar de seguir a una persona.
async function changeFollow(user, following) {
  if (following) {
    await unfollowUser(user.id);
  } else {
    await followUser(user.id);
  }

  await refreshPeople();
}

// Muestra la lista actual de personas seguidas.
async function loadFollowingUsers() {
  const container = document.getElementById("following-users");

  if (!container) {
    return;
  }

  try {
    const data = await getFollowingUsers();
    container.replaceChildren();

    if (data.users.length === 0) {
      showEmpty(container, "Todavía no seguís a ninguna persona.");
      return;
    }

    for (const user of data.users) {
      container.appendChild(
        createPerson(user, true, () => changeFollow(user, true)),
      );
    }
  } catch (error) {
    console.error("Error loading followed users:", error);
    showEmpty(container, "No se pudieron cargar las personas que seguís.");
  }
}

// Muestra usuarios recomendados por las conexiones existentes.
async function loadUserSuggestions() {
  const container = document.getElementById("user-suggestions");

  if (!container) {
    return;
  }

  try {
    const data = await getUserSuggestions();
    container.replaceChildren();

    if (data.users.length === 0) {
      showEmpty(container, "No hay personas sugeridas por ahora.");
      return;
    }

    for (const user of data.users) {
      container.appendChild(
        createPerson(user, false, () => changeFollow(user, false)),
      );
    }
  } catch (error) {
    console.error("Error loading user suggestions:", error);
    showEmpty(container, "No se pudieron cargar las sugerencias.");
  }
}

// Carga las categorías disponibles y las preferencias del usuario.
async function loadCategoryPreferences() {
  const container = document.getElementById("category-preferences");

  if (!container) {
    return;
  }

  try {
    const data = await getCategoryPreferences();
    container.replaceChildren();

    for (const category of data.categories) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = category.liked ? "chip active" : "chip";
      button.textContent = category.name;
      button.setAttribute("aria-pressed", String(category.liked));

      button.addEventListener("click", async () => {
        button.disabled = true;

        try {
          if (category.liked) {
            await unlikeCategory(category.code);
          } else {
            await likeCategory(category.code);
          }

          await Promise.all([
            loadCategoryPreferences(),
            loadActivitySuggestions(),
          ]);
        } catch (error) {
          console.error("Error updating category preference:", error);
          button.disabled = false;
        }
      });

      container.appendChild(button);
    }
  } catch (error) {
    console.error("Error loading category preferences:", error);
    showEmpty(container, "No se pudieron cargar las categorías.");
  }
}

// Busca personas por el texto escrito en el buscador.
async function searchUsers() {
  const searchInput = document.getElementById("user-search-input");
  const container = document.getElementById("user-search-results");

  if (!searchInput || !container) {
    return;
  }

  const text = searchInput.value.trim();

  if (!text) {
    container.replaceChildren();
    return;
  }

  try {
    const data = await userSearch(text);
    container.replaceChildren();

    if (data.users.length === 0) {
      showEmpty(container, "No se encontraron usuarios.");
      return;
    }

    for (const user of data.users) {
      container.appendChild(
        createPerson(user, user.following, () =>
          changeFollow(user, user.following),
        ),
      );
    }
  } catch (error) {
    console.error("Error searching users:", error);
    showEmpty(container, "No se pudo completar la búsqueda.");
  }
}

// Conecta el buscador y carga todas las secciones sociales.
export async function init() {
  const searchInput = document.getElementById("user-search-input");
  searchInput?.addEventListener("input", searchUsers);

  await Promise.all([
    loadSocialFeed(),
    loadActivitySuggestions(),
    loadFollowingUsers(),
    loadUserSuggestions(),
    loadCategoryPreferences(),
  ]);
}
