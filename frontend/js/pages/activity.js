import { createComment, getActivityDetail, joinActivity } from "../api.js";
import { toast } from "../components/toast.js";

// Carga el detalle y conecta inscripción, cancelación y comentarios.
export async function init() {
  const urlParams = new URLSearchParams(window.location.search);
  const activityId = urlParams.get("id");

  if (!activityId) return;

  try {
    const activity = await getActivityDetail(activityId);

    const factGrid = document.querySelectorAll(".fact-grid strong");
    if (factGrid.length >= 4) {
      if (activity.date) {
        const fechaObj = new Date(activity.date);
        factGrid[0].textContent = fechaObj.toLocaleDateString("es-CR", {
          day: "numeric",
          month: "long",
        });
        factGrid[1].textContent = fechaObj.toLocaleTimeString("es-CR", {
          hour: "2-digit",
          minute: "2-digit",
        });
      }

      // Priorizamos "place", si no, mostramos coordenadas
      let ubicacion = "Por definir";
      if (activity.place) {
        ubicacion = activity.place;
      } else if (activity.location && activity.location.latitude) {
        ubicacion = `${activity.location.latitude}, ${activity.location.longitude}`;
      }

      factGrid[2].textContent = ubicacion;
      factGrid[3].textContent = activity.difficulty || "General";
    }
    const titleEl = document.querySelector(".detail-banner h1");
    if (titleEl) titleEl.textContent = activity.name || "Actividad";

    const bannerContainer = document.querySelector(".detail-banner");
    if(bannerContainer && activity.photo){
      bannerContainer.style.backgroundImage = `url(${activity.photo})`;
      bannerContainer.style.backgroundSize = "cover";
      bannerContainer.style.backgroundPosition = "center";
      bannerContainer.style.boxShadow = "inset 0 0 0 2000px rgba(0,0,0,0.4)";
    }

    const bannerDescEl = document.querySelector(".detail-banner p");
    if (bannerDescEl) bannerDescEl.remove();

    const tagEl = document.querySelector(".detail-banner .tag");
    if (tagEl) tagEl.textContent = activity.category || "General";

    // Reemplazamos la descripción principal
    const h2Tags = Array.from(document.querySelectorAll("h2"));
    const aboutH2 = h2Tags.find((el) =>
      el.textContent.includes("Acerca de la actividad"),
    );
    if (aboutH2 && aboutH2.nextElementSibling) {
      aboutH2.nextElementSibling.textContent =
        activity.description || "Sin descripción disponible.";
    }

    const detailList = document.querySelector(".detail-list");
    if (detailList) {
      detailList.innerHTML = "";
      if (activity.detalles && Object.keys(activity.detalles).length > 0) {
        Object.entries(activity.detalles).forEach(([key, value]) => {
          const cleanKey =
            key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, " ");
          detailList.innerHTML += `<li><strong>${cleanKey}:</strong> ${value}</li>`;
        });
      } else {
        detailList.innerHTML =
          "<li>No hay detalles específicos para esta categoría.</li>";
      }
    }

    const totalCapacity = parseInt(activity.capacity) || 25;
    const availableSpots =
      activity.cupos !== undefined ? parseInt(activity.cupos) : totalCapacity;
    const enrolled = Math.max(0, totalCapacity - availableSpots);
    const pct =
      totalCapacity > 0
        ? Math.min(100, Math.round((enrolled / totalCapacity) * 100))
        : 0;

    const spotsEl = document.querySelector("#available-spots");
    if (spotsEl) spotsEl.textContent = availableSpots;

    const progressSpan = document.querySelector(".progress span");
    if (progressSpan) progressSpan.style.width = `${pct}%`;

    const capacityText = document.querySelector(".booking-card p");
    if (capacityText)
      capacityText.textContent = `${enrolled} personas inscritas de ${totalCapacity}`;

    const organizerName = document.querySelector(".organizer strong");
    const organizerAvatar = document.querySelector(".organizer .avatar");
    
    if (organizerName && activity.organizadorNombre) {
      organizerName.textContent = activity.organizadorNombre;
      
      if (organizerAvatar) {
        if (activity.avatar) {
          organizerAvatar.innerHTML = `<img src="${activity.avatar}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`;
        } else {
          organizerAvatar.textContent = activity.organizadorNombre.slice(0, 2).toUpperCase();
        }
      }
    }

    const commentsList = document.querySelector("#comments-list");
    if (commentsList) {
      const comentarios = activity.comentarios || [];
      if (comentarios.length === 0) {
        commentsList.innerHTML = `<p class="empty-state">Aún no hay comentarios. ¡Sé el primero en opinar!</p>`;
      } else {
        commentsList.innerHTML = comentarios
          .map(
            (c) => `
          <div class="comment">
            <span class="avatar">${(c.nombreUsuario || "U").slice(0, 2).toUpperCase()}</span>
            <div>
              <strong>${c.nombreUsuario || "Usuario"}</strong>
              <span class="rating">${"★".repeat(c.rating || 5)}${"☆".repeat(5 - (c.rating || 5))}</span>
              <p>${c.comentario}</p>
            </div>
          </div>
        `,
          )
          .join("");
      }
    }

    const actionBtn = document.querySelector('button[data-action="join"]');
    if (actionBtn) {
      const estado = activity.estadoUsuario;

      let statusLabel = document.querySelector("#enrollment-status");
      if (!statusLabel) {
        statusLabel = document.createElement("div");
        statusLabel.id = "enrollment-status";
        statusLabel.style.marginBottom = "10px";
        statusLabel.style.fontWeight = "bold";
        statusLabel.style.fontSize = "0.9rem";
        statusLabel.style.textAlign = "center";
        actionBtn.parentElement.insertBefore(statusLabel, actionBtn);
      }

      if (estado === "inscrito") {
        actionBtn.textContent = "Desinscribirme";
        actionBtn.className = "button secondary full";
        statusLabel.textContent = "✅ Estás inscrito en esta actividad";
        statusLabel.style.color = "var(--primary-color, green)";
      } else if (estado === "en_espera") {
        actionBtn.textContent = "Salir de lista de espera";
        actionBtn.className = "button secondary full";
        statusLabel.textContent = "⏳ Estás en la lista de espera";
        statusLabel.style.color = "var(--warning-color, orange)";
      } else {
        actionBtn.textContent = "Inscribirme";
        actionBtn.className = "button primary full";
        statusLabel.textContent = "";
      }

      if (!actionBtn.dataset.listenerAttached) {
        actionBtn.dataset.listenerAttached = "true";
        actionBtn.addEventListener("click", async () => {
          try {
            const res = await joinActivity(activityId);
            toast(res.message);
            init();
          } catch (error) {
            toast(error.message);
          }
        });
      }
    }
    const commentForm = document.querySelector("#comment-form");
    if (commentForm && !commentForm.dataset.listenerAttached) {
      commentForm.dataset.listenerAttached = "true";

      commentForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const formData = new FormData(commentForm);
        const comentario = formData.get("comment");
        const rating = formData.get("rating");

        try {
          await createComment(activityId, { comentario, rating });
          toast("Comentario publicado exitosamente");
          commentForm.reset();
          init();
        } catch (err) {
          toast(err.message || "Error al publicar el comentario");
        }
      });
    }
  } catch (error) {
    toast("No se pudo cargar la información de la actividad");
  }
}
