require("dotenv").config({ quiet:true });
const Redis = require("ioredis");

let valkeyClient;
let valkeyReplica;

async function connectValkey() {
  if (valkeyClient) {
    return valkeyClient;
  }
  const host = process.env.VALKEY_HOST || "127.0.0.1";
  const port = process.env.VALKEY_PORT || 6379;
  const replicarPort = process.env.VALKEY_REPLICAR_PORT || 6380;
  const password = process.env.VALKEY_PASSWORD || undefined;

  const commonOptions = {
    host,
    password,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  };



  valkeyClient = new Redis({
    ...commonOptions,
    port: Number(port)
  });

  valkeyReplica = new Redis({
    ...commonOptions,
    port: Number(replicarPort)
  });

  valkeyClient.on("error", (err) => {
    console.error("Error in Valkey primary connection:", err);
  });
  valkeyReplica.on("error", (err) => {
    console.error("Error in Valkey replica connection:", err);
  });

  try {
    await valkeyClient.connect();
    console.log(`Valkey Primary connected: ${host}:${port}`);
  } catch (error) {
    console.warn(`No se pudo conectar al Primary al iniciar.`);
  }
  try {
    await valkeyReplica.connect();
    console.log(`Valkey Replica connected: ${host}:${replicarPort}`);
  } catch (error) {
    console.warn(`No se pudo conectar al Replica al iniciar.`);
  }

  console.log(`Valkey connected: ${host}:${port}`);
  return valkeyClient;
}

function getValkey() {
  if (!valkeyClient) {
    throw new Error("Valkey has not been connected.");
  }
  if (valkeyClient.status === "ready") {
    return valkeyClient;
  }
  if(valkeyReplica && valkeyReplica.status === "ready") {
    console.log("Using Valkey Replica for read operations.");
    return valkeyReplica;
  }
  return valkeyClient;
}

async function closeValkey() {
  if (valkeyClient) {
    await valkeyClient.quit();
    valkeyClient = undefined;
    console.log("Valkey connection closed.");
  }
  if (valkeyReplica) {
    await valkeyReplica.quit();
    valkeyReplica = undefined;
    console.log("Valkey replica connection closed.");
  }
}

module.exports = {
  connectValkey,
  getValkey,
  closeValkey,
};
