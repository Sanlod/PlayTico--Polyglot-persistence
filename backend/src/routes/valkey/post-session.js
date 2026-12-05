require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");


    router.post("/login", async (req, res) => {
        try {
            const { token, userId, rol } = req.body;
            const valkey = getValkey();

            // Guardar sesión en Hash
            await valkey.hset(`sesion:${token}`, {
            user_id: userId,
            rol: rol,
            creada_en: new Date().toISOString(),
        });

        // Establecer el TTL de 24 horas (86400 segundos)
        await valkey.expire(`sesion:${token}`, 86400);

        res.json({ message: "Sesión iniciada correctamente", token });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
