const express = require("express");
const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { checkMemgraph } = require("../config/memgraph");
const { checkOpenSearch } = require("../config/opensearch");
const { checkCassandra } = require("../config/cassandra");

const router = express.Router();

router.get("/", async (request, response, next) => {
  try {
    const checks = {
      mongodb: () => getDatabase().command({ ping: 1 }, { timeoutMS: 5000 }),
      valkey: async () => {
        const pingResponse = await getValkey().ping();

        if (pingResponse !== "PONG") {
          throw new Error("Valkey did not respond with PONG.");
        }
      },
      memgraph: checkMemgraph,
      opensearch: checkOpenSearch,
      cassandra: checkCassandra,
    };
    // Un fallo no impide comprobar los otros motores.
    const results = await Promise.allSettled(
      Object.values(checks).map((check) => Promise.resolve().then(check))
    );
    const healthy = results.every((result) => result.status === "fulfilled");
    const engines = Object.fromEntries(
      Object.keys(checks).map((name, index) => [
        name, results[index].status === "fulfilled" ? "connected" : "unavailable",
      ])
    );

    response.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      service: "playtico-backend",
      ...engines,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
