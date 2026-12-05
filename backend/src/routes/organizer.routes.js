const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../config/mongodb');
const { getValkey } = require('../config/valkey');
const { getCassandra } = require('../config/cassandra');
const { requireAuth } = require("../middleware/auth.middleware");

const PUNTOS_POR_CHECKIN = 5;

/**
 * GET: Traer las actividades del usuario logueado
 * Ruta: /api/organizer/mis-actividades
 */
router.get('/mis-actividades', requireAuth, async (req, res) => {
    try {
        const db = getDatabase();
        const userId = req.auth.userId.toString();
        const cassandra = getCassandra();

        const actividades = await db.collection('activities').find({ organizadorId: userId })
            .sort({ date: 1 })
            .toArray();

        let listaAsistencias = [];
        let listaInscripciones = [];
        const query = 'SELECT * FROM playtico.activity_enrollments WHERE actividad_id = ? ';

        for (let act of actividades) {
            const params = [act._id.toString()];
            listaAsistencias.push(await cassandra.execute(query, params, { prepare: true }));
            const inscritos = await db.collection('inscripciones').find({ actividad: act._id.toString() }).toArray();
            if (inscritos.length > 0){
                const userIds = inscritos.map(ins => new ObjectId(ins.usuario));
                const usuariosMongo = await db.collection('users').find(
                    { _id: { $in: userIds } },
                    { projection: { avatar_url: 1 } }
                ).toArray();
                const inscritosConAvatar = inscritos.map(ins => {
                    const userDoc = usuariosMongo.find(u => u._id.toString() === ins.usuario);
                    return {
                        ...ins,
                        avatarUrl: userDoc ? userDoc.avatar_url : null
                    };
                });
                listaInscripciones.push(inscritosConAvatar);
            }else{
                listaInscripciones.push([]);
            }
        }

        res.json({ actividades, listaInscripciones, listaAsistencias });

    } catch (error) {
        res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
});

/**
 * PATCH: Realizar el check-in de un asistente a una actividad en Cassandra y sumar puntos en Valkey
 * Ruta: /api/organizer/checkin/:activity_id/:user_id
 */
router.patch('/checkin/:activity_id/:user_id', requireAuth, async (req, res) => {
    try {
        const db = getDatabase();
        const cassandra = getCassandra();
        const { activity_id, user_id } = req.params;

        let object_activity_id;
        try {
            object_activity_id = new ObjectId(activity_id);
        } catch (e) {
            return res.status(400).json({ error: 'Formato de activity_id inválido: ' + e.message });
        }

        const activity = await db.collection('activities').findOne({ _id: object_activity_id });
        if (!activity) return res.status(404).json({ error: 'Actividad no encontrada' });

        const query = 'INSERT INTO playtico.activity_enrollments (actividad_id, user_id, fecha) VALUES (?, ?, toTimestamp(now()))';
        const params = [activity_id, user_id];
        await cassandra.execute(query, params, { prepare: true });

        const valkey = getValkey();
        const fecha = new Date().toISOString().slice(0, 7);
        const categoria = activity.category || activity.categoria || "general";

        await valkey.zincrby(`leaderboard:${fecha}:${categoria}`, PUNTOS_POR_CHECKIN, user_id);
        await valkey.zincrby(`leaderboard:historico:${categoria}`, PUNTOS_POR_CHECKIN, user_id);

        await valkey.zincrby(`leaderboard:${fecha}:general`, PUNTOS_POR_CHECKIN, user_id);
        await valkey.zincrby(`leaderboard:historico:general`, PUNTOS_POR_CHECKIN, user_id);

        return res.json({ message: 'Check-in registrado con éxito' });

    } catch (error) {
        return res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
});

/**
 * GET: Obtener la lista completa de inscritos a una actividad
 * Ruta: /api/organizer/:activity_id/inscritos
 */
router.get('/:activity_id/inscritos', async (req, res) => {
    try {
        const db = getDatabase();
        const { activity_id } = req.params;

        let object_activity_id;
        try {
            object_activity_id = new ObjectId(activity_id);
        } catch (e) {
            return res.status(400).json({ error: 'Formato de activity_id inválido' });
        }

        const enrollments = await db.collection('enrollments')
            .find({ activity_id: object_activity_id })
            .toArray();

        return res.json(enrollments);

    } catch (error) {
        console.error('Error al obtener los inscritos:', error);
        return res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * GET: Obtener la lista filtrada de asistentes (que ya hicieron check-in)
 * Ruta: /api/organizer/:activity_id/asistentes
 */
router.get('/:activity_id/asistentes', async (req, res) => {
    try {
        const db = getDatabase();
        const { activity_id } = req.params;

        let object_activity_id;
        try {
            object_activity_id = new ObjectId(activity_id);
        } catch (e) {
            return res.status(400).json({ error: 'Formato de activity_id inválido' });
        }

        const attendees = await db.collection('enrollments')
            .find({ activity_id: object_activity_id, attended: true })
            .toArray();

        return res.json(attendees);

    } catch (error) {
        console.error('Error al obtener los asistentes:', error);
        return res.status(500).json({ error: 'Error interno del servidor' });
    }
});

module.exports = router;