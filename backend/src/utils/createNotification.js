const { getCassandra } = require("../config/cassandra");

async function createNotification(
  userId,
  type,
  message,
  referenceId = null
) {
  const cassandra = getCassandra();

  await cassandra.execute(
    `
    INSERT INTO notifications_by_user (
      user_id,
      created_at,
      notification_id,
      type,
      message,
      reference_id,
      is_read
    )
    VALUES (?, now(), uuid(), ?, ?, ?, false)
    USING TTL 86400 
    `, //ttl de 24 horas
    [
      userId,
      type,
      message,
      referenceId
    ],
    {
      prepare: true
    }
  );

  return true;
}

module.exports = {
  createNotification
};