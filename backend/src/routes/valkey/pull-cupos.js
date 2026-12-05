require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");

    router.get("/actividad/:actividad", async (req, res) => {
        try {
            const { actividad } = req.params;
            const valkey = getValkey();
            // Get cupos en Hash
            const cantidad = await valkey.get(`cupos_actividad:${actividad}` );

        if (cantidad){
            res.json({ cupos: parseInt(cantidad, 10) });
        }
        else {
            res.json( {message: "Cupos no asignados" });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
