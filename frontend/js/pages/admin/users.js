import {
  activateAdminUser,
  getAdminUsers,
  promoteAdminUser,
  suspendAdminUser,
} from "../../adminApi.js";
import { toast } from "../../components/toast.js";
import { escapeHtml } from "./shared.js";

let users = [];
let currentUserId = "";

function updateUserStats() {
  document.querySelector("#admin-active-users").textContent = users.filter(
    (user) => user.status === "active",
  ).length;
  document.querySelector("#admin-suspended-users").textContent = users.filter(
    (user) => user.status === "suspended",
  ).length;
}

function renderUsers(filter = "") {
  const body = document.querySelector("#admin-users-body");
  const normalizedFilter = filter.trim().toLowerCase();
  const filteredUsers = users.filter((user) =>
    [user.username, user.full_name, user.role, user.status]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(normalizedFilter)),
  );

  if (filteredUsers.length === 0) {
    body.innerHTML =
      '<tr><td colspan="4" class="empty-state">No se encontraron usuarios.</td></tr>';
    return;
  }

  body.innerHTML = filteredUsers
    .map((user) => {
      const id = String(user._id);
      const isAdmin = user.role === "admin";
      const isSuspended = user.status === "suspended";
      const isCurrentUser = id === currentUserId;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(user.full_name || user.username)}</strong><br />
            <small>@${escapeHtml(user.username)}</small>
          </td>
          <td>${isAdmin ? "Administrador" : "Usuario"}</td>
          <td>
            <span class="status ${isSuspended ? "" : "success"}">
              ${isSuspended ? "Suspendido" : "Activo"}
            </span>
          </td>
          <td>
            <button
              class="text-button"
              data-action="promote"
              data-user-id="${id}"
              ${isAdmin || isSuspended ? "disabled" : ""}
            >
              ${isAdmin ? "Ya es admin" : "Hacer admin"}
            </button>
            <button
              class="text-button ${isSuspended ? "" : "danger"}"
              data-action="${isSuspended ? "activate" : "suspend"}"
              data-user-id="${id}"
              ${isCurrentUser ? "disabled" : ""}
            >
              ${isCurrentUser ? "Tu cuenta" : isSuspended ? "Reactivar" : "Suspender"}
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

export async function loadUsers() {
  users = await getAdminUsers();
  renderUsers(document.querySelector("#admin-user-search").value);
  updateUserStats();
}

export function initUserPanel(userId, refreshAudit) {
  currentUserId = userId;

  document
    .querySelector("#admin-user-search")
    .addEventListener("input", (event) => {
      renderUsers(event.target.value);
    });

  document
    .querySelector("#admin-users-body")
    .addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");

      if (!button || button.disabled) {
        return;
      }

      button.disabled = true;

      try {
        if (button.dataset.action === "promote") {
          await promoteAdminUser(button.dataset.userId);
          toast("Usuario promovido a administrador.");
        }

        if (button.dataset.action === "suspend") {
          await suspendAdminUser(button.dataset.userId);
          toast("Usuario suspendido.");
        }

        if (button.dataset.action === "activate") {
          await activateAdminUser(button.dataset.userId);
          toast("Usuario reactivado.");
        }

        await Promise.all([loadUsers(), refreshAudit()]);
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    });
}
