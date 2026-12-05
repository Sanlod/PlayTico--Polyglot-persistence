require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { getCassandra } = require("../config/cassandra");
const { createNotification } = require("../utils/createNotification");
const { requireAuth } = require("../middleware/auth.middleware");
const { ObjectId } = require('mongodb');


//Maneja el botón para inscribirse o desincribirse de una actividad.
//Maneja la lógica de cupos y lista de espera.
    router.post('/:idActividad/inscripcion', requireAuth, async (req, res) => {
        try {
            const usuario = req.auth.userId.toString();
            const valkey = getValkey();
            const mongodb = getDatabase();
            const cassandra = getCassandra();
            const { idActividad } = req.params;
            //fijarse si el usuario ya está inscrito en la actividad
            const inscripcionExistente = await mongodb.collection("inscripciones").findOne({
                usuario,
                actividad: idActividad
            });

            const cola = await valkey.lrange(`cola_espera:${idActividad}`, 0, -1) || [];
            const enEspera = cola.includes(usuario);

            if (inscripcionExistente || enEspera) {
                if (inscripcionExistente) {
                    await mongodb.collection("inscripciones").deleteOne({ _id: inscripcionExistente._id });
                    const tamanoCola = await valkey.llen(`cola_espera:${idActividad}`);
                    if (tamanoCola > 0) {
                        const usuarioCola = await valkey.lpop(`cola_espera:${idActividad}`);
                        try{
                        const usuarioMongo = await mongodb.collection("users").findOne({_id: new ObjectId(usuarioCola)});
                        const nombreUsuarioCola = usuarioMongo.username;

                        await mongodb.collection("inscripciones").insertOne({
                            usuario: usuarioCola,
                            username: nombreUsuarioCola,
                            actividad: idActividad
                        });

                        await createNotification(
                            usuarioCola,
                            "waitlist_promoted",
                            "Se liberó un cupo y ahora estás inscrito en la actividad",
                            idActividad
                        );
                        }catch{
                            await valkey.lpush(`cola_espera:${idActividad}`, usuarioCola);
                            await valkey.incr(`cupos_actividad:${idActividad}`);  
                            res.json({message: `Error al insertar el último en cola`});
                        }
                    } else {
                        await valkey.incr(`cupos_actividad:${idActividad}`); 
                    }
                } else if (enEspera) {
                    await valkey.lrem(`cola_espera:${idActividad}`, 0, usuario);
                }
                res.json({ message: `Inscripción cancelada exitosamente` });
            } else {
                const cupos = await valkey.decr(`cupos_actividad:${idActividad}`);
                if (cupos >= 0) {
                    try{
                        const usuarioMongo = await mongodb.collection("users").findOne({_id: new ObjectId(usuario)});
                        const nombreUsuario = usuarioMongo.username;
                        await mongodb.collection("inscripciones").insertOne({
                            usuario,
                            username: nombreUsuario,
                            actividad: idActividad
                        });

                        await createNotification(
                            usuario,
                            "activity_registered",
                            "Tu inscripción fue realizada exitosamente",
                            idActividad
                        );

                        await cassandra.execute(
                            `
                            INSERT INTO social_activity_by_user (
                                user_id,
                                event_time,
                                activity_id,
                                event_type
                            )
                            VALUES (?, now(), ?, ?)
                            `,
                            [
                                usuario,
                                idActividad,
                                "registered"
                            ],
                            {
                                prepare: true
                            }
                        );

                        res.json({ message: `Inscripción realizada exitosamente` });
                    }catch{
                        await valkey.incr(`cupos_actividad:${idActividad}`);
                        res.json({message: `Error al guardar la inscripción. Cupo liberado de nuevo`});
                    }
                } else {
                    await valkey.incr(`cupos_actividad:${idActividad}`);
                    await valkey.rpush(`cola_espera:${idActividad}`, usuario);

                    await createNotification(
                        usuario,
                        "waitlist_joined",
                        "Fuiste agregado a la lista de espera",
                        idActividad
                    );

                    res.json({ message: `Cupos llenos, insertado en lista de espera` });
                }
            }
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

module.exports = router;