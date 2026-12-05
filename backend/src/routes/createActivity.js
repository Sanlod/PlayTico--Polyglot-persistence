require("dotenv").config({ quiet: true });

const express = require("express");

const { getDatabase } = require("../config/mongodb");
const { getOpenSearch } = require("../config/opensearch");
const { getValkey } = require("../config/valkey");
const { requireAuth } = require("../middleware/auth.middleware");
const { createMemActivity } = require("../utils/createMemActivity");

const router = express.Router();

router.post("/", requireAuth, async (request, response) => {
  try {
    const {
      name,
      category,
      description,
      date,
      capacity,
      latitude,
      longitude,
      lat,
      lon,
      difficulty,
      photo,
      place,
      ...extraFields
    } = request.body;

    const fotoBase64 = photo || "";
    const parsedCapacity = Number.parseInt(capacity, 10);
    const parsedLatitude = Number.parseFloat(latitude ?? lat);
    const parsedLongitude = Number.parseFloat(longitude ?? lon);

    if (
      !name ||
      !category ||
      !description ||
      !date ||
      !Number.isInteger(parsedCapacity) ||
      parsedCapacity < 1 ||
      !Number.isFinite(parsedLatitude) ||
      !Number.isFinite(parsedLongitude)
    ) {
      return response.status(400).json({
        error: "Los datos de la actividad no son válidos.",
      });
    }

    const organizerId = request.auth.userId.toString();
    const normalizedCategory = category.trim().toLowerCase();
    const database = getDatabase();
    const valkey = getValkey();
    const openSearch = getOpenSearch();

    const result = await database.collection("activities").insertOne({
      organizadorId: organizerId,
      name: name.trim(),
      category: normalizedCategory,
      description: description.trim(),
      date,
      capacity: parsedCapacity,
      place: place?.trim() || null,
      location: {
        latitude: parsedLatitude,
        longitude: parsedLongitude,
      },
      difficulty,
      photo: fotoBase64,
      detalles: extraFields,
    });

    const activityId = result.insertedId.toString();

    await valkey.set(`cupos_actividad:${activityId}`, String(parsedCapacity));

    await openSearch.index({
      index: "actividades",
      id: activityId,
      body: {
        name: name.trim(),
        category: normalizedCategory,
        description: description.trim(),
        place: place?.trim() || "Lugar no especificado",
        capacity: parsedCapacity,
        difficulty,
        date,
        photo: fotoBase64,
        location: {
          lat: parsedLatitude,
          lon: parsedLongitude,
        },
      },
      refresh: true,
    });

    await createMemActivity(activityId, normalizedCategory);

    return response.status(201).json({
      message: `Actividad ${name.trim()} creada exitosamente`,
      activityId,
    });
  } catch (error) {
    return response.status(500).json({
      error: error.message,
    });
  }
});

module.exports = router;
