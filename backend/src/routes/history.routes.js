const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { getCassandra } = require("../config/cassandra");
const { getDatabase } = require("../config/mongodb");
const { ObjectId } = require("mongodb");

const router = express.Router();

router.get("/", requireAuth, async (request, response, next) => {
  try {
    const { from, to } = request.query;
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
      (from !== undefined && (typeof from !== "string" || !datePattern.test(from))) ||
      (to !== undefined && (typeof to !== "string" || !datePattern.test(to)))
    ) {
      return response.status(400).json({ error: "Dates must use the YYYY-MM-DD format." });
    }

    const fromDate = from ? new Date(`${from}T00:00:00.000Z`) : null;
    const toDate = to ? new Date(`${to}T23:59:59.999Z`) : null;

    if (
      (fromDate && (Number.isNaN(fromDate.getTime()) || fromDate.toISOString().slice(0, 10) !== from)) ||
      (toDate && (Number.isNaN(toDate.getTime()) || toDate.toISOString().slice(0, 10) !== to))
    ) {
      return response.status(400).json({ error: "One or more dates are invalid." });
    }

    if (fromDate && toDate && fromDate > toDate) {
      return response.status(400).json({ error: "The starting date cannot be after the ending date." });
    }

    const userIdStr = String(request.auth?.userId || request.userId);

    const conditions = ["user_id = ?"];
    const parameters = [userIdStr];
    if (fromDate) {
      conditions.push("event_time >= minTimeuuid(?)");
      parameters.push(fromDate);
    }

    if (toDate) {
      conditions.push("event_time <= maxTimeuuid(?)");
      parameters.push(toDate);
    }

    const query = `
      SELECT
        toTimestamp(event_time) AS attended_at,
        activity_id,
        event_type
      FROM playtico.social_activity_by_user
      WHERE ${conditions.join(" AND ")}
      LIMIT 100
    `;

    const cassandra = getCassandra();
    const result = await cassandra.execute(query, parameters, {
      prepare: true,
      hints: [cassandra.datatype ? cassandra.datatype.text : 'text']
    });

    if (result.rows.length === 0) {
      return response.status(200).json({ total: 0, history: [] });
    }
    const db = getDatabase();
    
    const activityIdsStr = [...new Set(result.rows.map(row => row.activity_id))];
    const objectIds = activityIdsStr
      .filter(id => ObjectId.isValid(id))
      .map(id => new ObjectId(id));

    const actividadesMongo = await db.collection("activities").find(
      { _id: { $in: objectIds } },
      { projection: { name: 1, category: 1 } }
    ).toArray();

    const history = result.rows.map((row) => {
      const act = actividadesMongo.find(a => a._id.toString() === row.activity_id);
      
      return {
        attendedAt: row.attended_at,
        activityId: row.activity_id,
        activityName: act ? act.name : "Actividad Desconocida",
        category: act ? act.category : "General",
        eventType: row.event_type // 'registered' o 'attended'
      };
    });

    return response.status(200).json({
      total: history.length,
      history,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;