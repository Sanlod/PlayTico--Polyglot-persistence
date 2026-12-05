#!/bin/bash

PROJECT_ROOT=$(pwd)

echo "=== Desmontando OpenSearch ==="
cd "$PROJECT_ROOT/dbs/opensearch" && docker compose -f docker-compose-opensearch.yml down

echo "=== Desmontando Cassandra ==="
cd "$PROJECT_ROOT/dbs/cassandra" && docker compose down

echo "=== Desmontando Memgraph ==="
cd "$PROJECT_ROOT/dbs/memgraph" && docker compose down

echo "=== Desmontando Valkey ==="
cd "$PROJECT_ROOT/infra/valkey" 2>/dev/null || cd "$PROJECT_ROOT/dbs/valkey"
docker compose down

echo "=========================================="
echo "   ¡Todas las bases han sido bajadas!   "
echo "=========================================="