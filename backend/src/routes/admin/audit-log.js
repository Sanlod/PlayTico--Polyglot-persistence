const { getCassandra } = require("../../config/cassandra");

async function logAuditEvent({
  adminUserId,
  action,
  targetType,
  targetId,
  changes,
}) {
  const cassandra = getCassandra();
  const bucket = new Date().toISOString().slice(0, 7);
  const changesText = JSON.stringify(changes);

  await cassandra.execute(
    `INSERT INTO audit_logs (admin_user_id, created_at, action, target_type, target_id, changes)
     VALUES (?, now(), ?, ?, ?, ?)`,
    [adminUserId, action, targetType, targetId, changesText],
    { prepare: true },
  );

  await cassandra.execute(
    `INSERT INTO audit_logs_global (bucket, created_at, admin_user_id, action, target_type, target_id, changes)
     VALUES (?, now(), ?, ?, ?, ?, ?)`,
    [bucket, adminUserId, action, targetType, targetId, changesText],
    { prepare: true },
  );
}

module.exports = { logAuditEvent };
