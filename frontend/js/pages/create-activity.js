import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { createActivity } from "../api.js";
import { toast } from "../components/toast.js";

// Permite escoger las coordenadas haciendo clic en el mapa.
function initMap() {
  const mapElement = document.querySelector("#activity-map");
  const latitudeInput = document.querySelector("#activity-latitude");
  const longitudeInput = document.querySelector("#activity-longitude");

  if (!mapElement || !latitudeInput || !longitudeInput) {
    return;
  }

  const costaRicaCenter = [9.9281, -84.0907];

  const map = L.map(mapElement).setView(costaRicaCenter, 8);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  let marker;

  function selectLocation(latitude, longitude) {
    latitudeInput.value = latitude.toFixed(6);
    longitudeInput.value = longitude.toFixed(6);

    if (marker) {
      marker.setLatLng([latitude, longitude]);
      return;
    }

    marker = L.marker([latitude, longitude], {
      draggable: true,
    }).addTo(map);

    marker.on("dragend", () => {
      const position = marker.getLatLng();

      latitudeInput.value = position.lat.toFixed(6);
      longitudeInput.value = position.lng.toFixed(6);
    });
  }

  map.on("click", (event) => {
    selectLocation(event.latlng.lat, event.latlng.lng);
  });
}

// Envía al backend los datos escritos en el formulario.
function initForm() {
  const form = document.querySelector("#activity-form");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));

    const fileInput = document.querySelector("#imagen-actividad");
    if (fileInput && fileInput.files.length > 0){
      try{
        data.photo = await convertirABase64(fileInput.files[0]);
      }catch(e){
        toast("Error al procesar la imagen ");
        return;
      }
    }

    try {
      const response = await createActivity(data);
      toast(response.message || "Actividad creada con éxito");
      form.reset();
    } catch (error) {
      toast(error.message);
    }
  });
}

// Cambia los campos adicionales según la categoría elegida.
function initCategoryFields() {
  const category = document.querySelector("#category");
  const fields = document.querySelector("#category-fields");
  if (!category || !fields) return;

  const templates = {
    running:
      '<div class="two-columns"><label>Distancia (km)<input name="distancia" type="number" min="1"></label><label>Punto de encuentro<input name="punto_encuentro"></label></div>',

    football:
      '<div class="two-columns"><label>Tipo de cancha<input name="tipo_cancha"></label><label>Jugadores por equipo<input name="jugadores_equipo" type="number" min="2"></label></div>',

    cycling:
      '<div class="two-columns"><label>Distancia (km)<input name="distancia" type="number" min="1"></label><label>Tipo de ruta<select name="tipo_ruta"><option value="Carretera">Carretera</option><option value="Montaña">Montaña</option></select></label></div>',

    yoga: '<div class="two-columns"><label>Nivel de yoga<input name="nivel_yoga"></label><label class="check"><input name="requiere_colchoneta" type="checkbox" value="Sí"> Requiere colchoneta</label></div>',
  };

  category.addEventListener("change", () => {
    fields.innerHTML = templates[category.value] || "";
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

// Activa el formulario y los campos variables de la actividad.
export function init() {
  initForm();
  initCategoryFields();
  initMap();
}
