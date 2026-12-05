#!/bin/bash
set -e

PROJECT_ROOT=$(pwd)

echo "=== Configurando memoria del Kernel ==="
sudo sysctl -w vm.max_map_count=262144

echo "=== Levando Valkey ==="
cd "$PROJECT_ROOT/infra/valkey" 2>/dev/null || cd "$PROJECT_ROOT/dbs/valkey"
docker compose up -d

# echo "=== Levando Memgraph ==="
# cd "$PROJECT_ROOT/dbs/memgraph"
# docker compose up -d

# echo "=== Configurando replicación de Memgraph ==="
# echo "Esperando 5s a que Memgraph inicie..."
# sleep 5
# docker exec memgraph-replica mgconsole -eval "SET REPLICATION ROLE TO REPLICA WITH PORT 10000;" || true
# docker exec memgraph-main mgconsole -eval "REGISTER REPLICA replica_1 SYNC TO 'memgraph-replica:10000';" || true

echo "=== Levantando Cassandra ==="
cd "$PROJECT_ROOT/dbs/cassandra"
docker compose up -d

# echo "=== Levantando OpenSearch ==="
# cd "$PROJECT_ROOT/dbs/opensearch"
# docker compose -f docker-compose-opensearch.yml up -d

echo "=== Esperando a que Cassandra esté disponible ==="
until docker exec cassandra1 nodetool status 2>&1 | grep -q "UN"; do
  echo "Esperando a que los nodos de Cassandra pasen a estado UN..."
  sleep 5
done

echo "=== Esperando a que el puerto 9042 de Cassandra esté listo ==="
until nc -z localhost 9042 2>/dev/null; do
  echo "Esperando a que Cassandra abra el puerto CQL (9042)..."
  sleep 3
done

# Pausa de cortesía para asegurar que el protocolo CQL acepte handshake
sleep 5

echo "=== Inicializando esquemas en el Backend ==="
cd "$PROJECT_ROOT/backend"
npm run init:cassandra

echo "=========================================="
echo " ¡Todas las bases de datos están listas!"
echo " Puedes correr 'npm run dev' en /backend"
echo "=========================================="