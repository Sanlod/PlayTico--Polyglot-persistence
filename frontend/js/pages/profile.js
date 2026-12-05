import { getHistory, getProfile, logoutUser, updateProfile } from "../api.js";
import { toast } from "../components/toast.js";

// Convierte texto en contenido seguro antes de insertarlo como HTML.
function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = String(value ?? "");
  return element.innerHTML;
}

// Obtiene las iniciales que se muestran en el avatar.
function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

// Coloca los datos del usuario en la tarjeta y el formulario.
function renderProfile(user) {
  const avatarContainer = document.querySelector("#profile-avatar");

  if (user.avatarUrl) {
    avatarContainer.innerHTML = `<img src="${user.avatarUrl}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
  } else {
    avatarContainer.textContent = initials(user.fullName || user.username);
  }
  document.querySelector("#profile-name").textContent = user.fullName;
  document.querySelector("#profile-username").textContent = `@${user.username}`;
  document.querySelector("#profile-role").textContent =
    user.role === "admin" ? "Administrador" : "Participante";

  const form = document.querySelector("#profile-form");
  form.elements.fullName.value = user.fullName || "";
  form.elements.birthDate.value = user.birthDate
    ? user.birthDate.slice(0, 10)
    : "";
  //form.elements.avatar.value = user.avatarUrl || "";
}

// Dibuja el historial de actividades del rango consultado.
function renderHistory(data) {
  document.querySelector("#history-total").textContent = data.total;
  const timeline = document.querySelector("#history-list");

  if (data.history.length === 0) {
    timeline.innerHTML =
      '<div class="empty-state">No hay actividades en este rango de fechas.</div>';
    return;
  }

  timeline.innerHTML = data.history
    .map((item) => {
      const date = new Date(item.attendedAt);
      const day = new Intl.DateTimeFormat("es-CR", {
        day: "2-digit",
        month: "short",
      }).format(date);

      return `<article>
        <span>${day.toUpperCase()}</span>
        <div>
          <strong>${escapeHtml(item.activityName)}</strong>
          <p>${escapeHtml(item.category)} · Asistió</p>
        </div>
      </article>`;
    })
    .join("");
}

// Consulta el historial usando las fechas elegidas.
async function loadHistory() {
  const filters = Object.fromEntries(
    new FormData(document.querySelector("#history-filter")),
  );
  const data = await getHistory(filters);
  renderHistory(data);
}

// Carga el perfil y conecta edición, filtros y cierre de sesión.
export async function init() {
  const editButton = document.querySelector("#edit-profile-button");
  const cancelButton = document.querySelector("#cancel-profile-button");
  const profileForm = document.querySelector("#profile-form");
  const historyFilter = document.querySelector("#history-filter");
  const logoutButton = document.querySelector("#logout-button");

  try {
    const { user } = await getProfile();
    renderProfile(user);
  } catch (error) {
    toast(error.message);

    if (error.status === 401 || error.status === 403) {
      setTimeout(() => {
        window.location.href = "login.html";
      }, 700);
    }

    return;
  }

  try {
    await loadHistory();
  } catch (error) {
    toast(`No se pudo cargar el historial: ${error.message}`);
  }

  editButton.addEventListener("click", () => {
    profileForm.hidden = false;
    editButton.hidden = true;
  });

  cancelButton.addEventListener("click", () => {
    profileForm.hidden = true;
    editButton.hidden = false;
  });

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = profileForm.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(profileForm));
    const fileInput = document.querySelector("#avatar-file");
    if (fileInput && fileInput.files.length > 0) {
      try {
         data.avatar = await convertirABase64(fileInput.files[0]); 
      } catch(e) {
         toast("Error al procesar la foto");
         return; 
      }
    }

    button.disabled = true;

    try {
      const result = await updateProfile(data);
      renderProfile(result.user);
      profileForm.hidden = true;
      editButton.hidden = false;
      toast(result.message);
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });

  historyFilter.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await loadHistory();
    } catch (error) {
      toast(error.message);
    }
  });

  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      await logoutUser();
      window.location.href = "login.html";
    } catch (error) {
      toast(error.message);
      logoutButton.disabled = false;
    }
  });
}

function convertirABase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}