const { Client } = require("@opensearch-project/opensearch");
require("dotenv").config({ quiet:true });

const nodes= (process.env.OPENSEARCH_NODES || "https://localhost:9200")
  .split(",").map(host => host.trim()).filter(Boolean);

const client = new Client({
  nodes: nodes,
  auth: {
    username: process.env.OPENSEARCH_USER || "admin",
    password: process.env.OPENSEARCH_PASSWORD || 'OpensearchContra1@',
  },
  requestTimeout: 5000,
  maxRetries: 3,
  // Configuración existente para el certificado autofirmado de desarrollo.
  ssl: { rejectUnauthorized: false },
});

async function checkOpenSearch() {
  const result = await client.cluster.health();
  if (!["green", "yellow"].includes(result.body.status)) {
    throw new Error("OpenSearch cluster is not ready.");
  }
}

async function connectOpenSearch() {
  await checkOpenSearch();
  return client;
}

function getOpenSearch() {
  if (!client) {
    throw new Error("OpenSearch cliente no inicializado");
  }
  return client;
}

async function closeOpenSearch() { await client.close(); }

async function inicializarIndice() {
    const indexName = 'actividades';
    
    try {
        // Verifica si el índice ya existe
        const { body: exists } = await client.indices.exists({ index: indexName });
        
        if (!exists) {
            // Si no existe, lo crea con el mapeo geo_point
            await client.indices.create({
                index: indexName,
                body: {
                    mappings: {
                        properties: {
                            location: {
                                type: "geo_point"
                            }
                        }
                    }
                }
            });
            console.log(`[OpenSearch] Índice '${indexName}' creado con mapeo geo_point.`);
        } else {
            console.log(`[OpenSearch] El índice '${indexName}' ya está configurado.`);
        }
    } catch (error) {
        console.error("[OpenSearch] Error al inicializar el índice:", error.message);
    }
}

inicializarIndice();

// Mantener compatible el cliente importado por test-opensearch.js.
module.exports = client;
module.exports.checkOpenSearch = checkOpenSearch;
module.exports.connectOpenSearch = connectOpenSearch;
module.exports.closeOpenSearch = closeOpenSearch;
module.exports.getOpenSearch = getOpenSearch;