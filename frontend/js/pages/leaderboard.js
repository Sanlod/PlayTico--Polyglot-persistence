import { getLeaderboard } from "../api.js";

function drawRanking(rows) {
  const list = document.querySelector("#ranking-list");
  const podium = document.querySelector(".podium");

  // Si no hay datos, limpiamos ambas secciones
  if (!rows || rows.length === 0) {
    podium.innerHTML = "";
    list.innerHTML = '<p style="text-align:center; padding: 2rem;">Aún no hay puntos registrados en esta categoría.</p>';
    return;
  }

  // Separar el Top 3 del resto de competidores
  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);

  // Dibujar el podio dinámicamente
  if (podium) {
    // Definimos el orden en el que aparecen en el HTML: 2do, 1ero, 3ero
    const podiumConfig = [
      { data: top3[1], class: "second", pos: 2 },
      { data: top3[0], class: "first", pos: 1, extra: "<span>👑</span>", avatarClass: "coral" },
      { data: top3[2], class: "third", pos: 3 }
    ];

    let podiumHTML = "";
    podiumConfig.forEach(p => {
      if (p.data) {
        const avatarContent = (p.data.avatarUrl || p.data.avatar_url)
          ? `<img src="${p.data.avatarUrl || p.data.avatar_url}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`
          : p.data.nombre.slice(0, 2).toUpperCase();
        podiumHTML += `
          <article class="${p.class}">
            ${p.extra || ""}
            <span class="avatar ${p.avatarClass || ""}">${avatarContent}</span>
            <strong>${p.pos}</strong>
            <p>${p.data.nombre}</p>
            <small>${p.data.puntos} pts</small>
          </article>
        `;
      } else {
        // Si hay menos de 3 personas en el ranking, dejamos la columna vacía
        podiumHTML += `<article class="${p.class}"></article>`;
      }
    });
    podium.innerHTML = podiumHTML;
  }

  // Dibujar la lista restante (del 4to en adelante)
  if (rest.length > 0) {
    list.innerHTML = rest
      .map(
        (row) =>{
          const avatarContent = (row.avatarUrl || row.avatar_url)
            ? `<img src="${row.avatarUrl || row.avatar_url}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;" />`
            : row.nombre.slice(0, 2).toUpperCase();

          return `<div class="ranking-row">
            <strong>${row.posicion}</strong>
            <span class="avatar small">${avatarContent}</span>
            <span>${row.nombre}</span>
            <b>${row.puntos} pts</b>
          </div>`;
        }
      )
      .join("");
  } else {
    list.innerHTML = "";
  }
}

async function initRanking(type = "historico") {
  const category = document.querySelector("#ranking-category")?.value || "general";
  let date;

  if (type === "mensual") {
    const dateInput = document.querySelector("#ranking-date")?.value;
    // Usa la fecha del input, o cae al mes actual si está vacío
    date = dateInput || new Date().toISOString().slice(0, 7);
  }

  try {
    const data = await getLeaderboard(type, category, date);
    drawRanking(data.leaderboard);
    if (data.leaderboard.length === 0) {
        document.querySelector("#ranking-list").innerHTML = '<p style="text-align:center; padding: 2rem;">Aún no hay puntos registrados en esta categoría.</p>';
    } else {
        drawRanking(data.leaderboard);
    }
  } catch {
    console.error("Error cargando ranking:", error);
    drawRanking([]);
    document.querySelector("#ranking-list").innerHTML = '<p style="text-align:center;">Error al cargar el ranking.</p>';
  }
}

export function init() {
  const dateInput = document.querySelector("#ranking-date");
  const categoryInput = document.querySelector("#ranking-category");

  // Establecer el input de fecha al mes actual por defecto
  if (dateInput) {
    dateInput.value = new Date().toISOString().slice(0, 7);
  }

  initRanking();

  // Recargar al cambiar categoría
  categoryInput?.addEventListener("change", () => {
    const type = document.querySelector("[data-ranking].active")?.dataset.ranking || "historico";
    initRanking(type);
  });

  // Recargar al cambiar la fecha
  dateInput?.addEventListener("change", () => {
    const type = document.querySelector("[data-ranking].active")?.dataset.ranking || "historico";
    if (type === "mensual") initRanking(type);
  });

  // Recargar al cambiar entre mensual/histórico
  document.querySelectorAll("[data-ranking]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-ranking]").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      
      // Mostrar u ocultar el selector de fecha según el tipo
      if (dateInput) {
        dateInput.style.display = button.dataset.ranking === "mensual" ? "inline-block" : "none";
      }
      
      initRanking(button.dataset.ranking);
    });
  });
}