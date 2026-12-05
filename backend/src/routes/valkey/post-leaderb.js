require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");



    router.post("/checkin", async (req, res) => {
        try {
            const { puntos, userId, categoria, fecha } = req.body;
            const valkey = getValkey();

            await valkey.zincrby(`leaderboard:${fecha}:${categoria}`,
            puntos, userId);

            await valkey.zincrby(`leaderboard:historico:${categoria}`, 
                puntos, userId
            );

        res.json({ message: "Insertado correctamente" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
