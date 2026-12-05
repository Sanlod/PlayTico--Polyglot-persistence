require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getDatabase } = require("../config/mongodb");
const { ObjectId } = require("mongodb");
const { getValkey } = require("../config/valkey");
const { requireAuth } = require("../middleware/auth.middleware");
const { getOpenSearch } = require('../config/opensearch');

router.post('/:actividadId/clonar', requireAuth, async (req, res) => {
        try {
            const { actividadId } = req.params;
            const mongodb = getDatabase();
            const valkey = getValkey();
            const openSearch = getOpenSearch();

            const actividad = await mongodb.collection("activities").findOne({ _id: new ObjectId(actividadId) });
            if (!actividad) {
                return res.status(404).json({ error: "Actividad no encontrada" });
            }

            if (actividad.organizadorId !== req.auth.userId.toString()) {
                return res.status(403).json({ message: "No tienes permiso para clonar esta actividad" });
            }

            const { organizadorId, name, category, description, date, capacity,
                location, difficulty, photo, place, detalles } = actividad;

            let nuevaFecha;
           if (req.body.nuevaFecha) {
                nuevaFecha = new Date(req.body.nuevaFecha);
            } else {
                nuevaFecha = new Date(date);
                nuevaFecha.setDate(nuevaFecha.getDate() + 7);
            }


            const resultado = await mongodb.collection("activities").insertOne({
                organizadorId,
                name,
                category,
                description,
                date: nuevaFecha,
                capacity: parseInt(capacity),
                location,
                difficulty,
                photo,
                place,
                detalles
            });

            await valkey.set(`cupos_actividad:${resultado.insertedId.toString()}`, capacity);

            const documento = {
                name,
                category,
                description,
                place: place || "Lugar no especificado",
                capacity: parseInt(capacity),
                difficulty,
                date: nuevaFecha,
                location: {
                    lat: parseFloat(location.latitude),
                    lon: parseFloat(location.longitude)
                }
            };


            await openSearch.index({
                index: 'actividades',
                id: resultado.insertedId.toString(),
                body: documento,
                refresh: true
            });


        res.json({ message: `Actividad ${name} clonada exitosamente para ${nuevaFecha.toLocaleDateString()}`,
                    id: resultado.insertedId.toString() });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;


