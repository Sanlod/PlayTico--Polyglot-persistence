const express = require("express");
const { ObjectId } = require("mongodb");
const { getDatabase } = require("../../config/mongodb");
const { logAuditEvent } = require("./audit-log");

const router = express.Router();

const userProjection = {
  username: 1,
  full_name: 1,
  avatar_url: 1,
  role: 1,
  status: 1,
  created_at: 1,
  updated_at: 1,
};

router.patch("/:id/promote", async (request, response) => {
  try {
    const database = getDatabase();
    const { id } = request.params;

    if (!ObjectId.isValid(id)) {
      return response.status(400).json({
        error: "Identificador de usuario inválido",
      });
    }

    const user = await database.collection("users").findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: {
          role: "admin",
          updated_at: new Date(),
        },
      },
      {
        returnDocument: "after",
        projection: userProjection,
      },
    );

    if (!user) {
      return response.status(404).json({ error: "Usuario no encontrado" });
    }

    await logAuditEvent({
      adminUserId: request.auth.userId.toString(),
      action: "promote_user",
      targetType: "user",
      targetId: id,
      changes: {
        role: "admin",
        username: user.username,
      },
    });

    return response.json({
      message: "Usuario promovido a administrador",
      user,
    });
  } catch (error) {
    console.error("Error promoviendo usuario:", error.message);
    return response.status(500).json({
      error: "Error interno al promover usuario",
    });
  }
});

router.get("/", async (request, response) => {
  try {
    const users = await getDatabase()
      .collection("users")
      .find({}, { projection: userProjection })
      .sort({ created_at: -1 })
      .toArray();

    return response.json(users);
  } catch (error) {
    console.error("Error listando usuarios:", error.message);
    return response.status(500).json({
      error: "Error interno al listar usuarios",
    });
  }
});

router.patch("/:id/suspend", async (request, response) => {
  try {
    const database = getDatabase();
    const { id } = request.params;

    if (!ObjectId.isValid(id)) {
      return response.status(400).json({
        error: "Identificador de usuario inválido",
      });
    }

    if (id === request.auth.userId.toString()) {
      return response.status(400).json({
        error: "No podés suspender tu propia cuenta",
      });
    }

    const user = await database.collection("users").findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "suspended",
          suspended_at: new Date(),
          updated_at: new Date(),
        },
      },
      {
        returnDocument: "after",
        projection: userProjection,
      },
    );

    if (!user) {
      return response.status(404).json({ error: "Usuario no encontrado" });
    }

    await logAuditEvent({
      adminUserId: request.auth.userId.toString(),
      action: "suspend_user",
      targetType: "user",
      targetId: id,
      changes: {
        status: "suspended",
        username: user.username,
      },
    });

    return response.json({ message: "Usuario suspendido", user });
  } catch (error) {
    console.error("Error suspendiendo usuario:", error.message);
    return response.status(500).json({
      error: "Error interno al suspender usuario",
    });
  }
});

router.patch("/:id/activate", async (request, response) => {
  try {
    const database = getDatabase();
    const { id } = request.params;

    if (!ObjectId.isValid(id)) {
      return response.status(400).json({
        error: "Identificador de usuario inválido",
      });
    }

    const objectId = new ObjectId(id);
    const existingUser = await database.collection("users").findOne(
      { _id: objectId },
      { projection: { status: 1 } },
    );

    if (!existingUser) {
      return response.status(404).json({
        error: "Usuario no encontrado",
      });
    }

    if (existingUser.status !== "suspended") {
      return response.status(400).json({
        error: "La cuenta no está suspendida",
      });
    }

    const user = await database.collection("users").findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          status: "active",
          updated_at: new Date(),
        },
        $unset: {
          suspended_at: "",
        },
      },
      {
        returnDocument: "after",
        projection: userProjection,
      },
    );

    await logAuditEvent({
      adminUserId: request.auth.userId.toString(),
      action: "activate_user",
      targetType: "user",
      targetId: id,
      changes: {
        status: "active",
        username: user.username,
      },
    });

    return response.json({
      message: "Usuario reactivado",
      user,
    });
  } catch (error) {
    console.error("Error reactivando usuario:", error.message);
    return response.status(500).json({
      error: "Error interno al reactivar usuario",
    });
  }
});

module.exports = router;
