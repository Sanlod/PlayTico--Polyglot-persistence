require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { ObjectId } = require("mongodb");
const { requireAuth } = require("../middleware/auth.middleware");

    router.get('/:idActividad', requireAuth, async (req, res) => {
        try {
            const {idActividad} = req.params;
            const mongodb = getDatabase();
            const valkey = getValkey();
            const usuarioActual = req.auth.userId.toString();

                        const activity = await mongodb.collection("activities")
                .findOne({ _id: new ObjectId(idActividad) });

            if (!activity) {
                return res.status(404).json({ error: "Actividad no encontrada" });
            }

            const usuario = activity.organizadorId;

            const organizerId = ObjectId.isValid(usuario) ? new ObjectId(usuario) : usuario;
            const nombreUsuario = await mongodb.collection("users").findOne({ _id: organizerId });

            const avatar = nombreUsuario?.avatar_url || null;

            const organizadorNombre = nombreUsuario?.full_name || nombreUsuario?.username || "Usuario desconocido";

            const comentarios = await mongodb.collection("comentarios").find({ actividad: idActividad }).toArray();

            const cupos = await valkey.get(`cupos_actividad:${idActividad}`);

            let estadoUsuario = "no_inscrito";

            const inscripcion = await mongodb.collection("inscripciones").findOne({
                usuario: { $in: [usuarioActual, req.auth.userId] },
                actividad: idActividad
            });

        if (inscripcion) {
            estadoUsuario = "inscrito";
        } else {
            const cola = await valkey.lrange(`cola_espera:${idActividad}`, 0, -1);
            if (cola && cola.includes(usuarioActual)) {
                estadoUsuario = "en_espera";
            }
        }

        res.json({ ...activity, cupos: cupos !== null ? parseInt(cupos) : activity.capacity,
                 comentarios, organizadorNombre, estadoUsuario, avatar });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });


module.exports = router;
