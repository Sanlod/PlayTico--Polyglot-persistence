const express = require("express");
const router = express.Router();

const { getCassandra } = require("../config/cassandra");
const { requireAuth } = require("../middleware/auth.middleware");


// GET notificaciones
router.get("/notifications-list", requireAuth, async (req, res) => {
  try {
    const cassandra = getCassandra();
    const userId = req.auth.userId.toString();

    const result = await cassandra.execute(
      `
      SELECT *
      FROM notifications_by_user
      WHERE user_id = ?
      `,
      [userId],
      {
        prepare: true
      }
    );

    return res.status(200).json({
      notifications: result.rows
    });

  } catch (error) {
    console.error("Error loading notifications:", error);

    return res.status(500).json({
      error: "Could not load notifications"
    });
  }
});


// PATCH marcar notificación como leída
router.patch("/notifications-marked/:createdAt", requireAuth, async (req, res) => {
    try {
      const cassandra = getCassandra();
      const userId = req.auth.userId.toString();
      const { createdAt } = req.params;

      await cassandra.execute(
        `
        UPDATE notifications_by_user
        USING TTL 86400
        SET is_read = true
        WHERE user_id = ?
        AND created_at = ?
        `,
        [
          userId,
          createdAt
        ],
        {
          prepare: true
        }
      );

      return res.status(200).json({
        message: "Notification marked as read"
      });

    } catch (error) {
      console.error(
        "Error marking notification as read:",
        error
      );

      return res.status(500).json({
        error: "Could not mark notification as read"
      });
    }
  }
);


module.exports = router;