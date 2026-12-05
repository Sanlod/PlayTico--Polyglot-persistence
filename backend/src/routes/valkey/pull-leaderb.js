require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");
const {getDatabase} = require("../../config/mongodb");
const {ObjectId} = require("mongodb");



    router.get("/leaderboard/:tipo", async (req, res) => {
        try {
            const { tipo } = req.params;
            const {categoria, fecha} = req.query;
            const valkey = getValkey();

            if (!categoria) {
                return res.status(400).json({ error: "La categoría es requerida" });
            }
            let key = "";
            const catSuffix = categoria === "general" ? "general" : categoria;
            if (tipo == "mensual"){
                if (!fecha) {
                    return res.status(400).json({ error: "La fecha (YYYY-MM) es requerida para el leaderboard mensual" }); }
                key = `leaderboard:${fecha}:${catSuffix}`;
            }
            else if (tipo == "historico"){
                key = `leaderboard:historico:${catSuffix}`;
            }
            else {
                return res.status(400).json({ error: "Tipo de leaderboard no válido" });
            }
            const rawData = await valkey.zrevrange(key, 0, 9, "WITHSCORES");

            const userIds = [];
            for (let i = 0; i < rawData.length; i += 2) {
                userIds.push(rawData[i]);
            }
            const db = getDatabase(); // Ajusta esto a tu función real de conexión
            const usuariosMongo = await db.collection('users').find(
                {_id: { $in: userIds.map(id => new ObjectId(id)) }}, {projection: {full_name:1, 
                    username:1, avatar_url:1}}
            ).toArray();
            
            
            const leaderboard = [];
            for (let i = 0; i < rawData.length; i += 2) {
                const id = rawData[i];
                const usuarioTal = usuariosMongo.find(u => u._id.toString() == id);
                const nombreTal = usuarioTal ? usuarioTal.username : "UsuarioAnonimo";
                leaderboard.push({
                    posicion: (i /2) + 1,
                    userId: id,
                    nombre: nombreTal,
                    avatar_url: usuarioTal?.avatar_url || null,
                    puntos: parseInt(rawData[i + 1], 10),});
                
            }

            res.json({ tipo, categoria, leaderboard });
    }

     catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
