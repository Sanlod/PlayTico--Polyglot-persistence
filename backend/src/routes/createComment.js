require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { ObjectId } = require("mongodb");
const { requireAuth } = require("../middleware/auth.middleware");
const { getDatabase } = require("../config/mongodb");



    router.post('/:idActividad/comentarios', requireAuth, async (req, res) => {
        try {
            const { comentario, rating } = req.body;
            const { idActividad } = req.params;
            const mongodb = getDatabase();
            const usuario = req.auth.userId;
            const nombreUsuario = await mongodb.collection("users").findOne({ _id: usuario });
            const nombreUsuarioStr = nombreUsuario?.full_name || nombreUsuario?.username || "Usuario desconocido";

            const actividad = await mongodb.collection("activities").findOne({ _id: new ObjectId(idActividad) });
            if (!actividad) {
                return res.status(404).json({ error: "Actividad no encontrada" });
            }

            const fechaActividad = new Date(actividad.date);
            const ahora = new Date();

            if (fechaActividad > ahora) {
                return res.status(400).json({ error: "No puedes comentar en una actividad que aún no ha ocurrido." });
            }

            await mongodb.collection("comentarios").insertOne({
                actividad: idActividad,
                nombreUsuario: nombreUsuarioStr,
                rating: parseInt(rating) || 5,
                comentario
            });

        res.json({ message: `Comentario creado exitosamente` });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;