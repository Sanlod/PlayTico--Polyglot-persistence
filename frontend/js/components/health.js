import { getHealth } from "../api.js";

// Consulta el backend y muestra cuántos motores están disponibles.
export async function updateHealth() {
  const status = document.querySelector("#api-status");
  if (!status) return;
  try {
    const health = await getHealth();
    const connected = [
      "mongodb",
      "valkey",
      "memgraph",
      "opensearch",
      "cassandra",
    ].filter((key) => health[key] === "connected").length;
    status.className = "api-status online";
    status.innerHTML = `<span></span> API disponible · ${connected}/5 motores`;
  } catch {
    status.className = "api-status offline";
    status.innerHTML = "<span></span> API sin conexión · modo demostración";
  }
}
