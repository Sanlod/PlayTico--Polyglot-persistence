import { searchActivities } from "../api.js";
import { updateHealth } from "../components/health.js";
import { toast } from "../components/toast.js";

const root = document.body.dataset.root || ".";

// Convierte una actividad recibida de la API en una tarjeta HTML.
function activityCard(activity) {
  // Si hay foto, la ponemos de fondo. Si no, queda vacío para usar el color por defecto.
  const bgStyle = activity.photo 
    ? `style="background-image: url('${activity.photo}'); background-size: cover; background-position: center;"` 
    : '';
    
  // Si no hay foto, renderizamos el emoji. Si hay foto, lo ocultamos.
  const iconContent = activity.photo ? '' : `<span>${activity.icon}</span>`;

  return `<article class="activity-card" data-category="${activity.category}">
    <div class="activity-image ${activity.tone}" ${bgStyle}>
      ${iconContent}
      <span class="tag">${activity.category}</span>
    </div>
    <div class="activity-body">
      <div class="activity-date">${activity.date}</div>
      <h3>${activity.title}</h3>
      <p>⌖ ${activity.place}</p>
      <div class="activity-meta">
        <span>${activity.level}</span>
        <strong>${activity.spots} cupos</strong>
      </div>
      <a class="card-link" href="${root}/pages/activity.html?id=${activity.id}">Ver actividad <span>→</span></a>
    </div>
  </article>`;
}

// Conecta la búsqueda y los filtros de la página principal.
export function init() {
  const grid = document.querySelector("#activity-grid");
  const search = document.querySelector("#activity-search");
  const distanceInput = document.querySelector("#distance-filter");
  const chips = [...document.querySelectorAll("[data-filter]")];
  let category = "all";

  const draw = async () => {
    const term = search.value.trim();
    const params = {};
    if (term) params.texto = term;
    if (category !== "all") params.categoria = category;

    // La ubicación solo se solicita al filtrar por distancia.
    if (distanceInput && distanceInput.value) {
      params.distancia = distanceInput.value;
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 5000,
          });
        });
        params.lat = pos.coords.latitude;
        params.lon = pos.coords.longitude;
      } catch (err) {
        toast(
          "No pudimos obtener tu ubicación. Mostrando resultados generales.",
        );
        delete params.distancia;
      }
    }

    try {
      const data = await searchActivities(params);
      const actividades = data.actividades || [];
      grid.innerHTML = actividades.length
        ? actividades
            .map((a) =>
              activityCard({
                ...a,
                title: a.name || a.nombre,
                place: a.place || "Ubicación desconocida",
                level: a.difficulty || "Desconocido",
                spots: a.cuposDisponibles ?? "N/A",
                tone: "neutral",
                photo: a.photo, 
                icon: "🏃‍♂️",
              }),
            )
            .join("")
        : `<div class="empty-state">No encontramos actividades con esos filtros.</div>`;
    } catch (error) {
      toast(error.message);
    }
  };

  search.addEventListener("input", draw);
  if (distanceInput) distanceInput.addEventListener("input", draw); // Escuchar evento de distancia

  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      chips.forEach((item) => item.classList.remove("active"));
      chip.classList.add("active");
      category = chip.dataset.filter;
      draw();
    }),
  );
  draw();
}

updateHealth();
