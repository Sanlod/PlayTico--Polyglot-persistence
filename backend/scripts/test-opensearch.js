// backend/scripts/test-opensearch.js
require("dotenv").config();
const client = require("../src/config/opensearch");

async function main() {
  const health = await client.cluster.health();
  console.log("Estado del cluster:", health.body.status);

  // Escritura de prueba
  await client.index({
    index: "actividades",
    body: { nombre: "Prueba backend", categoria: "test" },
    refresh: true,
  });
  console.log("Escritura de prueba completada.");

  // Lectura de prueba
  const search = await client.search({
    index: "actividades",
    body: { query: { match: { categoria: "test" } } },
  });
  console.log(
    "Lectura de prueba completada. Resultados encontrados:",
    search.body.hits.total.value
  );
}

main().catch((err) => {
  console.error("Error de conexion con OpenSearch:", err.message);
  process.exit(1);
});
