import { getAdminAudit } from "../../adminApi.js";
import { toast } from "../../components/toast.js";
import { escapeHtml, formatDate, parseChanges } from "./shared.js";

function auditText(row) {
  const changes = parseChanges(row.changes);
  const targetUsername = row.target_username || changes.username;
  const targetUser = targetUsername
    ? `@${targetUsername}`
    : row.target_id;

  if (row.action === "promote_user") {
    return `El usuario ${targetUser} fue promovido a administrador.`;
  }

  if (row.action === "suspend_user") {
    return `El usuario ${targetUser} fue suspendido.`;
  }

  if (row.action === "activate_user") {
    return `El usuario ${targetUser} fue reactivado.`;
  }

  if (row.action === "delete_activity") {
    return `Se eliminó la actividad ${changes.name || row.target_id}.`;
  }

  if (row.action === "change_capacity") {
    return `El cupo cambió de ${changes.from} a ${changes.to}.`;
  }

  return `${row.action} sobre ${row.target_type} ${row.target_id}.`;
}

function renderAudit(rows) {
  const list = document.querySelector("#admin-audit-list");

  if (rows.length === 0) {
    list.innerHTML =
      '<p class="empty-state">No hay movimientos para este mes.</p>';
    return;
  }

  list.innerHTML = rows
    .map(
      (row) => `
        <article>
          <span>${escapeHtml(formatDate(row.created_at))}</span>
          <div>
            <strong>${escapeHtml(row.action)}</strong>
            <p>${escapeHtml(auditText(row))}</p>
            <small>Admin: ${escapeHtml(
              row.admin_username ? `@${row.admin_username}` : row.admin_user_id,
            )}</small>
          </div>
        </article>
      `,
    )
    .join("");
}

export async function loadAudit() {
  const bucket = document.querySelector("#admin-audit-month").value;
  const rows = await getAdminAudit(bucket);
  renderAudit(rows);
}

export function initAuditPanel() {
  const monthInput = document.querySelector("#admin-audit-month");
  monthInput.value = new Date().toISOString().slice(0, 7);
  monthInput.addEventListener("change", () => {
    loadAudit().catch((error) => toast(error.message));
  });
}
