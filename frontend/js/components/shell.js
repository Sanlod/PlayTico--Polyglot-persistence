import { getProfile, logoutUser } from "../api.js";
import { toast } from "./toast.js";

const body = document.body;
const root = body.dataset.root || ".";

// Construye el encabezado y el pie compartidos por las páginas.
export function renderShell() {
  const header = document.querySelector("#site-header");
  if (header && !body.classList.contains("auth-body")) {
    header.innerHTML = `<header class="site-header"><div class="container nav-wrap"><a class="brand" href="${root}/index.html"><img src="${root}/assets/logo.svg" alt=""><span>PlayTico</span></a><button class="menu-button" aria-label="Abrir menú" aria-expanded="false">☰</button><nav class="main-nav"><a href="${root}/index.html">Actividades</a><a href="${root}/pages/social.html">Comunidad</a><a href="${root}/pages/leaderboard.html">Clasificación</a><a href="${root}/pages/organizer.html">Organizar</a></nav><div class="nav-actions"><a class="icon-link" href="${root}/pages/notifications.html" aria-label="Notificaciones">●</a><a class="icon-link" href="${root}/pages/messages.html" aria-label="Mensajes">✉</a><a class="profile-link" href="${root}/pages/profile.html"><span class="avatar small">JH</span><span>Mi perfil</span></a></div></div></header>`;
    const menu = header.querySelector(".menu-button");
    menu.addEventListener("click", () => {
      const open = header.classList.toggle("menu-open");
      menu.setAttribute("aria-expanded", String(open));
    });
  }
  const footer = document.querySelector("#site-footer");
  if (footer)
    footer.innerHTML = `<footer class="site-footer"><div class="container footer-grid"><div><a class="brand" href="${root}/index.html"><img src="${root}/assets/logo.svg" alt=""><span>PlayTico</span></a><p>Personas activas, comunidades más fuertes.</p></div><div><strong>Explorar</strong><a href="${root}/index.html">Actividades</a><a href="${root}/pages/leaderboard.html">Clasificación</a></div><div><strong>Cuenta</strong><a href="${root}/pages/login.html">Iniciar sesión</a><a href="${root}/pages/register.html">Registrarse</a></div></div><div class="container footer-bottom">Proyecto académico · Bases de Datos II</div></footer>`;
}

// Ajusta el menú según exista o no una sesión activa.
export async function updateSessionNavigation() {
  const actions = document.querySelector(".nav-actions");
  if (!actions) return;

  try {
    const { user } = await getProfile();
    const avatar = actions.querySelector(".profile-link .avatar");
    const label = actions.querySelector(".profile-link span:last-child");
    const name = user.fullName || user.username;
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
    if (user.avatarUrl) {
      avatar.innerHTML = `<img src="${user.avatarUrl}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
    } else {
      avatar.textContent = initials;
    }
    
    label.textContent = user.fullName?.split(/\s+/)[0] || "Mi perfil";

    if (user.role === "admin") {
      const adminLink = document.createElement("a");
      adminLink.className = "button secondary";
      adminLink.href = `${root}/pages/admin.html`;
      adminLink.textContent = "Administración";
      actions.insertBefore(adminLink, actions.querySelector(".profile-link"));
    }

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "button secondary";
    logoutButton.textContent = "Salir";
    logoutButton.addEventListener("click", async () => {
      try {
        await logoutUser();
        window.location.href = `${root}/pages/login.html`;
      } catch (error) {
        toast(error.message);
      }
    });

    actions.append(logoutButton);
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      actions.innerHTML = `<a class="button secondary" href="${root}/pages/login.html">Iniciar sesión</a><a class="button primary" href="${root}/pages/register.html">Registrarse</a>`;
    }
  }
}
