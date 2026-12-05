const express = require("express");
const { ObjectId } = require("mongodb");
const { getCassandra } = require("../../config/cassandra");
const { getDatabase } = require("../../config/mongodb");

const router = express.Router();

router.get("/", async (request, response) => {
  try {
    const cassandra = getCassandra();
    const { adminUserId } = request.query;
    const bucket = request.query.bucket || new Date().toISOString().slice(0, 7);

    let result;

    if (adminUserId) {
      result = await cassandra.execute(
        "SELECT * FROM audit_logs WHERE admin_user_id = ? LIMIT 200",
        [adminUserId],
        { prepare: true },
      );
    } else {
      result = await cassandra.execute(
        "SELECT * FROM audit_logs_global WHERE bucket = ? LIMIT 200",
        [bucket],
        { prepare: true },
      );
    }

    const rows = result.rows.map((row) => {
      let createdAt = new Date().toISOString();

      if (row.created_at) {
        if (typeof row.created_at.getDate === "function") {
          createdAt = row.created_at.getDate().toISOString();
        } else if (row.created_at instanceof Date) {
          createdAt = row.created_at.toISOString();
        } else {
          const parsedDate = new Date(row.created_at);

          if (!Number.isNaN(parsedDate.getTime())) {
            createdAt = parsedDate.toISOString();
          }
        }
      }

      return {
        ...row,
        created_at: createdAt,
      };
    });

    const userIds = new Set();

    for (const row of rows) {
      const adminId = String(row.admin_user_id || "");
      const targetId = String(row.target_id || "");

      if (ObjectId.isValid(adminId)) {
        userIds.add(adminId);
      }

      if (row.target_type === "user" && ObjectId.isValid(targetId)) {
        userIds.add(targetId);
      }
    }

    const objectIds = [...userIds].map((id) => new ObjectId(id));
    const users = objectIds.length
      ? await getDatabase()
          .collection("users")
          .find(
            { _id: { $in: objectIds } },
            { projection: { username: 1 } },
          )
          .toArray()
      : [];

    const usernames = new Map(
      users.map((user) => [user._id.toString(), user.username]),
    );

    const enrichedRows = rows.map((row) => ({
      ...row,
      admin_username:
        usernames.get(String(row.admin_user_id || "")) || null,
      target_username:
        row.target_type === "user"
          ? usernames.get(String(row.target_id || "")) || null
          : null,
    }));

    return response.json(enrichedRows);
  } catch (error) {
    console.error("Error consultando auditoría:", error.message);
    return response.status(500).json({
      error: "Error interno al consultar auditoría",
    });
  }
});

module.exports = router;
