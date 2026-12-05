const express = require("express");
const { ObjectId } = require("mongodb");
const { getDatabase } = require("../../config/mongodb");
const { getValkey } = require("../../config/valkey");
const { getOpenSearch } = require("../../config/opensearch");
const { getSession } = require("../../config/memgraph");
const { createNotification } = require("../../utils/createNotification");
const { logAuditEvent } = require("./audit-log");

const router = express.Router();

async function deleteSearchActivity(activityId) {
  try {
    await getOpenSearch().delete({
      index: "actividades",
      id: activityId,
      refresh: true,
    });
  } catch (error) {
    if (error.meta?.statusCode !== 404) {
      throw error;
    }
  }
}

async function deleteGraphActivity(activityId) {
  const session = await getSession();

  try {
    await session.run(
      `
      MATCH (activity:Activity {id: $activityId})
      DETACH DELETE activity
      `,
      { activityId },
    );
  } finally {
    await session.close();
  }
}

async function updateSearchCapacity(activityId, activity, capacity) {
  const openSearch = getOpenSearch();

  try {
    await openSearch.update({
      index: "actividades",
      id: activityId,
      body: { doc: { capacity } },
      refresh: true,
    });
  } catch (error) {
    if (error.meta?.statusCode !== 404) {
      throw error;
    }

    await openSearch.index({
      index: "actividades",
      id: activityId,
      body: {
        name: activity.name,
        category: activity.category,
        description: activity.description,
        place: activity.place || "Lugar no especificado",
        capacity,
        difficulty: activity.difficulty,
        date: activity.date,
        location: {
          lat: activity.location?.latitude,
          lon: activity.location?.longitude,
        },
      },
      refresh: true,
    });
  }
}

async function promoteWaitingUsers(
  database,
  valkey,
  activityId,
  availableSpots,
) {
  let promoted = 0;

  while (promoted < availableSpots) {
    const userId = await valkey.lpop(`cola_espera:${activityId}`);

    if (!userId) {
      break;
    }

    const alreadyEnrolled = await database
      .collection("inscripciones")
      .findOne({ usuario: userId, actividad: activityId });

    if (alreadyEnrolled) {
      continue;
    }

    await database.collection("inscripciones").insertOne({
      usuario: userId,
      actividad: activityId,
    });

    await createNotification(
      userId,
      "waitlist_promoted",
      "Se liberó un cupo y ahora estás inscrito en la actividad",
      activityId,
    );

    promoted += 1;
  }

  return promoted;
}

router.get("/", async (request, response) => {
  try {
    const activities = await getDatabase()
      .collection("activities")
      .find(
        {},
        {
          projection: {
            name: 1,
            category: 1,
            date: 1,
            capacity: 1,
            place: 1,
            organizadorId: 1,
          },
        },
      )
      .sort({ date: -1 })
      .toArray();

    return response.json(activities);
  } catch (error) {
    console.error("Error listando actividades:", error.message);
    return response.status(500).json({
      error: "Error interno al listar actividades",
    });
  }
});

router.delete("/:id", async (request, response) => {
  try {
    const database = getDatabase();
    const valkey = getValkey();
    const { id } = request.params;

    if (!ObjectId.isValid(id)) {
      return response.status(400).json({
        error: "Identificador de actividad inválido",
      });
    }

    const objectId = new ObjectId(id);
    const activity = await database
      .collection("activities")
      .findOne({ _id: objectId });

    if (!activity) {
      return response.status(404).json({
        error: "Actividad no encontrada",
      });
    }

    await Promise.all([
      deleteSearchActivity(id),
      deleteGraphActivity(id),
      valkey.del(`cupos_actividad:${id}`, `cola_espera:${id}`),
    ]);

    await Promise.all([
      database.collection("inscripciones").deleteMany({ actividad: id }),
      database.collection("comentarios").deleteMany({ actividad: id }),
      database.collection("activities").deleteOne({ _id: objectId }),
    ]);

    await logAuditEvent({
      adminUserId: request.auth.userId.toString(),
      action: "delete_activity",
      targetType: "activity",
      targetId: id,
      changes: { deleted: true, name: activity.name },
    });

    return response.json({
      message: "Actividad eliminada",
      activity,
    });
  } catch (error) {
    console.error("Error eliminando actividad:", error.message);
    return response.status(500).json({
      error: "Error interno al eliminar actividad",
    });
  }
});

router.patch("/:id/capacity", async (request, response) => {
  try {
    const database = getDatabase();
    const valkey = getValkey();
    const { id } = request.params;
    const { capacity } = request.body;

    if (!ObjectId.isValid(id)) {
      return response.status(400).json({
        error: "Identificador de actividad inválido",
      });
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
      return response.status(400).json({
        error: "La capacidad debe ser un número entero mayor que cero",
      });
    }

    const objectId = new ObjectId(id);
    const activity = await database
      .collection("activities")
      .findOne({ _id: objectId });

    if (!activity) {
      return response.status(404).json({
        error: "Actividad no encontrada",
      });
    }

    const enrolledCount = await database
      .collection("inscripciones")
      .countDocuments({ actividad: id });

    if (capacity < enrolledCount) {
      return response.status(400).json({
        error: `La actividad ya tiene ${enrolledCount} personas inscritas`,
      });
    }

    const updatedActivity = await database
      .collection("activities")
      .findOneAndUpdate(
        { _id: objectId },
        {
          $set: {
            capacity,
            updated_at: new Date(),
          },
        },
        { returnDocument: "after" },
      );

    const initialAvailableSpots = capacity - enrolledCount;
    const promotedUsers = await promoteWaitingUsers(
      database,
      valkey,
      id,
      initialAvailableSpots,
    );
    const availableSpots = initialAvailableSpots - promotedUsers;

    await Promise.all([
      valkey.set(`cupos_actividad:${id}`, String(availableSpots)),
      updateSearchCapacity(id, activity, capacity),
    ]);

    await logAuditEvent({
      adminUserId: request.auth.userId.toString(),
      action: "change_capacity",
      targetType: "activity",
      targetId: id,
      changes: {
        from: activity.capacity,
        to: capacity,
        promotedUsers,
      },
    });

    return response.json({
      message: "Cupo actualizado",
      activity: updatedActivity,
      availableSpots,
      promotedUsers,
    });
  } catch (error) {
    console.error("Error actualizando cupo:", error.message);
    return response.status(500).json({
      error: "Error interno al actualizar cupo",
    });
  }
});

module.exports = router;
