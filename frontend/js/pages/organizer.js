import { apiRequest } from "../api.js";
import { toast } from "../components/toast.js";

// Carga las actividades organizadas y conecta clonación y asistencia.
export async function init() {
  const content = document.querySelector("#organizer-content");
  if (!content) return;

  try {
    // Trae el JSON consolidado del backend
    const response = await apiRequest("/organizer/mis-actividades");
    const actividades = response.actividades || [];
    const listaInscripciones = response.listaInscripciones || [];
    const listaAsistencias = response.listaAsistencias || [];

    if (actividades.length === 0) {
      content.innerHTML = `<div class="empty-state">No has creado ninguna actividad aún.</div>`;
      return;
    }

    content.innerHTML = ""; // Limpiar mensaje de carga

    // Iterar usando el índice para coincidir con las sub-listas
    actividades.forEach((act, index) => {
      const fechaFormat =
        new Date(act.date).toLocaleDateString("es-CR") +
        " · " +
        new Date(act.date).toLocaleTimeString("es-CR", {
          hour: "2-digit",
          minute: "2-digit",
        });

      const inscritos = listaInscripciones[index] || [];

      // Cassandra devuelve un objeto ResultSet. Extraemos la propiedad rows.
      const asistenciasData =
        listaAsistencias[index]?.rows || listaAsistencias[index] || [];

      // Convertimos los asistentes en un Set para búsquedas rápidas (dependiendo de cómo se llame tu columna en Cassandra)
      const asistentesSet = new Set(
        asistenciasData.map((a) => a.user_id || a.usuario_id),
      );

      let filasHTML = inscritos.length
        ? ""
        : `<tr><td colspan="4" style="text-align:center;">Nadie se ha inscrito todavía.</td></tr>`;

      inscritos.forEach((ins) => {
        const nombreUsuario = ins.username;
        const idUsuario = ins.usuario;
        const nombreDisplay = nombreUsuario ? nombreUsuario : `Usuario ${idUsuario.slice(-4)}`;
        const asistio = asistentesSet.has(idUsuario);

        const avatarContent = (ins.avatarUrl || ins.avatar_url)
          ? `<img src="${ins.avatarUrl || ins.avatar_url}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`
          : nombreDisplay.slice(0, 2).toUpperCase();

        filasHTML += `
          <tr>
            <td><span class="avatar small">${avatarContent}</span> ${nombreDisplay}</td>
            <td>Confirmada</td>
            <td>
              ${
                asistio
                  ? `<span class="status success">Presente</span>`
                  : `<span class="status">Pendiente</span>`
              }
            </td>
            <td>
              ${
                asistio
                  ? `<button class="checkin-button done" disabled>✓ Asistencia registrada</button>`
                  : `<button class="checkin-button" data-act="${act._id}" data-usr="${idUsuario}">Marcar asistencia</button>`
              }
            </td>
          </tr>
        `;
      });

      content.innerHTML += `
        <div class="content-card table-card" style="margin-bottom: 2rem;">
          <div class="table-heading" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
            <div>
              <h2>${act.name}</h2>
              <p>${fechaFormat} | ⌖ ${act.place || "Ver ubicación"}</p>
            </div>
            <div style="display: flex; gap: 0.5rem; align-items: center;">
              <span class="status success">${inscritos.length}/${act.capacity} inscritos</span>
              <button class="button secondary small clone-btn" data-id="${act._id}">⎘ Clonar actividad</button>
            </div>
          </div>
          <div class="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Participante</th>
                  <th>Estado</th>
                  <th>Check-in</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${filasHTML}
              </tbody>
            </table>
          </div>
        </div>
      `;
    });

    // 3. Asignar los eventos a los botones de clonar y check-in
    document.querySelectorAll(".clone-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const actId = e.target.dataset.id;
        try {
          const res = await apiRequest(`/actividades/${actId}/clonar`, {
            method: "POST",
            body: JSON.stringify({}),
          });
          toast(res.message || "Actividad clonada");
          init();
        } catch (error) {
          toast(error.message);
        }
      });
    });

    document.querySelectorAll(".checkin-button:not(.done)").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const actId = e.target.dataset.act;
        const usrId = e.target.dataset.usr;
        try {
          await apiRequest(`/organizer/checkin/${actId}/${usrId}`, {
            method: "PATCH",
          });
          toast("Check-in exitoso, puntos otorgados.");
          init();
        } catch (error) {
          toast(error.message);
        }
      });
    });
  } catch (error) {
    content.innerHTML = `<div class="empty-state">Error al cargar las actividades \n o no tiene actividadses registradas.</div>`;
    toast(error.message);
  }
}
