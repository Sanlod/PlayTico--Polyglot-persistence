const neo4j = require("neo4j-driver");

const driver = neo4j.driver(
  process.env.MEMGRAPH_URI || "bolt://localhost:7687",
  neo4j.auth.basic(process.env.MEMGRAPH_USER || "", process.env.MEMGRAPH_PASSWORD || ""),
  { connectionTimeout: 5000, 
    connectionAcquisitionTimeout: 5000,
    maxTransactionRetryTime: 15000}
);

async function getSession() { return driver.session(); }

async function closeDriver() { await driver.close(); }

async function checkMemgraph() {
  const session = await getSession();
  try {
    await session.run("RETURN 1 AS available", {}, { timeout: 5000 });
  } finally {
    await session.close();
  }
}

async function connectMemgraph() {
  await checkMemgraph();
  return driver;
}

module.exports = { driver, getSession, closeDriver, checkMemgraph, connectMemgraph };
