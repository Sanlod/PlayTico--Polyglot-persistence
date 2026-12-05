import {
  deleteAdminActivity,
  getAdminActivities,
  updateAdminCapacity,
} from "../../adminApi.js";
import { toast } from "../../components/toast.js";
import { escapeHtml, formatDate } from "./shared.js";

let activities = [];

function updateActivityStats() {
  document.querySelector("#admin-activities-total").textContent =
    activities.length;
}

function renderActivities() {
  const body = document.querySelector("#admin-activities-body");

  if (activities.length === 0) {
    body.innerHTML =
      '<tr><td colspan="5" class="empty-state">No hay actividades registradas.</td></tr>';
    return;
  }

  body.innerHTML = activities
    .map(
      (activity) => `
        <tr>
          <td><strong>${escapeHtml(activity.name)}</strong></td>
          <td>${escapeHtml(activity.category || "Sin categoría")}</td>
          <td>${escapeHtml(formatDate(activity.date))}</td>
          <td>
            <input
              class="capacity-input"
              type="number"
              min="1"
              value="${Number(activity.capacity) || 1}"
              data-capacity
            />
          </td>
          <td>
            <button
              class="text-button"
              data-action="capacity"
              data-activity-id="${activity._id}"
            >
              Guardar cupo
            </button>
            <button
              class="text-button danger"
              data-action="delete"
              data-activity-id="${activity._id}"
            >
              Eliminar
            </button>
          </td>
        </tr>
      `,
    )
    .join("");
}

export async function loadActivities() {
  activities = await getAdminActivities();
  renderActivities();
  updateActivityStats();
}

export function initActivityPanel(refreshAudit) {
  document
    .querySelector("#admin-activities-body")
    .addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");

      if (!button || button.disabled) {
        return;
      }

      const activityId = button.dataset.activityId;
      button.disabled = true;

      try {
        if (button.dataset.action === "capacity") {
          const input = button.closest("tr").querySelector("[data-capacity]");
          const capacity = Number.parseInt(input.value, 10);

          if (!Number.isInteger(capacity) || capacity < 1) {
            throw new Error("Ingresá una capacidad mayor que cero.");
          }

          const result = await updateAdminCapacity(activityId, capacity);
          const promotedText = result.promotedUsers
            ? ` Se promovieron ${result.promotedUsers} personas de la lista de espera.`
            : "";
          toast(`Cupo actualizado.${promotedText}`);
        }

        if (button.dataset.action === "delete") {
          const accepted = window.confirm(
            "¿Querés eliminar esta actividad y sus inscripciones?",
          );

          if (!accepted) {
            button.disabled = false;
            return;
          }

          await deleteAdminActivity(activityId);
          toast("Actividad eliminada.");
        }

        await Promise.all([loadActivities(), refreshAudit()]);
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    });
}
