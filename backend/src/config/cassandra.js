const cassandra = require("cassandra-driver");

let client;

async function connectCassandra() {
  if (client) return client;

  const candidate = new cassandra.Client({
    contactPoints: (process.env.CASSANDRA_CONTACT_POINTS || "127.0.0.1")
      .split(",").map((host) => host.trim()).filter(Boolean),
    localDataCenter: process.env.CASSANDRA_LOCAL_DC || "dc1",
    keyspace: process.env.CASSANDRA_KEYSPACE || "playtico",
    socketOptions: { readTimeout: 5000 },
  });

  try {
    await candidate.connect();
    await candidate.execute("SELECT release_version FROM system.local");
    client = candidate;
    return client;
  } catch (error) {
    await candidate.shutdown().catch(() => {});
    throw error;
  }
}

function getCassandra() {
  if (!client) throw new Error("Cassandra has not been connected.");
  return client;
}

async function checkCassandra() {
  await getCassandra().execute("SELECT release_version FROM system.local");
}

async function closeCassandra() {
  if (client) {
    await client.shutdown();
    client = undefined;
  }
}

module.exports = { connectCassandra, getCassandra, checkCassandra, closeCassandra };
