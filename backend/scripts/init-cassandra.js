require("dotenv").config();
const cassandra = require("cassandra-driver");

const client = new cassandra.Client({
  contactPoints: [
    process.env.CASSANDRA_CONTACT_POINTS || "127.0.0.1"
  ],
  localDataCenter: process.env.CASSANDRA_LOCAL_DC || "dc1"
});

async function initCassandra() {
  try {
    await client.connect();

    // 1. Crear Keyspace si no existe
    await client.execute(`
      CREATE KEYSPACE IF NOT EXISTS playtico
      WITH replication = {
        'class': 'NetworkTopologyStrategy',
        'dc1': 2
      }
    `);
    // 2. Tabla: Historial de actividades por usuario - modificada
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.social_activity_by_user (
        user_id TEXT,
        event_time TIMEUUID,
        activity_id TEXT,
        event_type TEXT,
        PRIMARY KEY (user_id, event_time)
      ) WITH CLUSTERING ORDER BY (event_time DESC)
      `);

    // 3. Tabla: Auditoría filtrada por administrador
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.audit_logs (
        admin_user_id TEXT,
        created_at TIMEUUID,
        action TEXT,
        target_type TEXT,
        target_id TEXT,
        changes TEXT,
        PRIMARY KEY (admin_user_id, created_at)
      ) WITH CLUSTERING ORDER BY (created_at DESC)
    `);

    // 4. Tabla: Auditoría global (para consultas generales sin filtro de admin)
    // Se usa 'bucket' (ej. "2026-09") como Partition Key para evitar un ALLOW FILTERING
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.audit_logs_global (
        bucket TEXT,
        created_at TIMEUUID,
        admin_user_id TEXT,
        action TEXT,
        target_type TEXT,
        target_id TEXT,
        changes TEXT,
        PRIMARY KEY (bucket, created_at)
      ) WITH CLUSTERING ORDER BY (created_at DESC)
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.activity_enrollments (
        actividad_id TEXT,
        user_id TEXT,
        fecha TIMESTAMP,
        PRIMARY KEY (actividad_id, user_id)
      )
    `);

    // Tabla: Mensajes de una conversación
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.messages_by_conversation (
        conversation_id TEXT,
        sent_at TIMEUUID,
        sender_id TEXT,
        message TEXT,
        PRIMARY KEY (conversation_id, sent_at)
      ) WITH CLUSTERING ORDER BY (sent_at DESC)
    `);  

    // Tabla: conversaciones por usuario
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.conversations_by_user (
        user_id TEXT,
        last_message_at TIMEUUID,
        conversation_id TEXT,
        other_user_id TEXT,
        last_message TEXT,
        PRIMARY KEY (user_id, last_message_at)
      ) WITH CLUSTERING ORDER BY (last_message_at DESC)
    `);
    
    // Tabla de notificacion
    await client.execute(`
      CREATE TABLE IF NOT EXISTS playtico.notifications_by_user (
        user_id TEXT,
        created_at TIMEUUID,
        notification_id UUID,
        type TEXT,
        message TEXT,
        reference_id TEXT,
        is_read BOOLEAN,
        PRIMARY KEY (user_id, created_at)
      ) WITH CLUSTERING ORDER BY (created_at DESC)
    `);

    console.log("Cassandra initialized successfully");
  } catch (error) {
    console.error("Error initializing Cassandra:", error);
  } finally {
    await client.shutdown();
  }
}

initCassandra();