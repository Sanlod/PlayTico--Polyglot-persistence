require("dotenv").config({ quiet: true });

const app = require("./app");
//archivos de conexión a los motores de base de datos
const { connectMongoDB, closeMongoDB } = require("./config/mongodb");
const { connectMemgraph, closeDriver } = require("./config/memgraph");
const { connectOpenSearch, closeOpenSearch } = require("./config/opensearch");
const { connectCassandra, closeCassandra } = require("./config/cassandra");
const { connectValkey, closeValkey } = require("./config/valkey");

const port = Number.parseInt(process.env.PORT, 10) || 3000;
let server;
let stopping = false;
//cerrar las conexiones de los clientes de base de datos al cerrar el servidor
async function closeConnections() {
  const results = await Promise.allSettled([
    Promise.resolve().then(closeMongoDB),
    Promise.resolve().then(closeDriver),
    Promise.resolve().then(closeOpenSearch),
    Promise.resolve().then(closeCassandra),
    Promise.resolve().then(closeValkey),
  ]);
  return results.some((result) => result.status === "rejected");
}
//iniciar el servidor y las conexiones a los motores de base de datos.
async function startServer() {
  try {
    await connectMongoDB();
    await connectMemgraph();
    await connectOpenSearch();
    await connectCassandra();
    await connectValkey();

    server = app.listen(port, () => {
      console.log(`PlayTico backend running on http://localhost:${port}`);
    });
    server.on("error", () => {
      console.error("HTTP server failed to start.");
      void stopServer("HTTP_ERROR", 1);
    });
    console.log("Backend startup completed successfully.");
  } catch (error) {
    console.error("Backend startup failed. Check engine availability and configuration.", error);
    await closeConnections();
    process.exitCode = 1;
  }
}

async function stopServer(signal, exitCode = 0) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal} received. Closing the backend...`);

  // Evita quedar esperando indefinidamente conexiones o clientes.
  const timeout = setTimeout(() => process.exit(1), 15000);
  try {
    if (server && server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  } catch (error) {
    exitCode = 1;
  }
  const closeFailed = await closeConnections();
  clearTimeout(timeout);
  process.exit(closeFailed ? 1 : exitCode);
}

// Registrar las señales después del arranque evita cerrar clientes a medio conectar.
startServer().then(() => {
  if (server) {
    process.on("SIGINT", () => void stopServer("SIGINT"));
    process.on("SIGTERM", () => void stopServer("SIGTERM"));
  }
});
