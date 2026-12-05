//Ejecutar en memgraph-replica
SET REPLICATION ROLE TO REPLICA WITH PORT 10000;

//Ejecutar en memgraph-main
REGISTER REPLICA replica_1 SYNC TO "memgraph-replica:10000";

//Datos de prueba (ejecutar en memgraph-main)
CREATE (:User {username: "juan"});
CREATE (:User {username: "maria"});
MATCH (a:User {username: "juan"}), (b:User {username: "maria"})
CREATE (a)-[:FOLLOWS]->(b);