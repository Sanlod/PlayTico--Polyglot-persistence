// backend/scripts/test-memgraph.js
require("dotenv").config();
const { getSession, closeDriver } = require("../src/config/memgraph");

async function main() {
  const session = await getSession();
  try {
    // Escritura de prueba
    await session.run(
      "CREATE (:TestNode {createdAt: timestamp()})"
    );
    console.log("Escritura de prueba completada.");

    // Lectura de prueba
    const result = await session.run(
      "MATCH (n:TestNode) RETURN count(n) AS total"
    );
    const total = result.records[0].get("total").toNumber();
    console.log("Lectura de prueba completada. TestNode encontrados:", total);
  } finally {
    await session.close();
    await closeDriver();
  }
}

main().catch((err) => {
  console.error("Error de conexion con Memgraph:", err.message);
  process.exit(1);
});
