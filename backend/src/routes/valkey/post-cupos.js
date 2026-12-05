require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");



    router.post("/actualizarCupos", async (req, res) => {
        try {
            const { actividad, cantidad} = req.body;
            const valkey = getValkey();

            // Guardar cupos en Hash
            await valkey.set(`cupos_actividad:${actividad}`, cantidad );

        res.json({ message: `Cupos para actividad ${actividad}:`, cantidad });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
