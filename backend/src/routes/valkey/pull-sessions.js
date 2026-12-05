require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const { getValkey } = require("../../config/valkey");



    router.get("/sessions", async (req, res) => {
        try {
            const valkey = getValkey();
            const keys = [];
            const rawData = valkey.scanStream({match: "sesion:*", count: 100,});

            for await (const resultKeys of rawData){
                keys.push(...resultKeys);
            }
            
            if (keys.length === 0){
                return res.json({ total: 0, sesiones: []});
            }

            const pipeline = valkey.pipeline();
            keys.forEach((key) => pipeline.hgetall(key));
            const results = await pipeline.exec();

            const sessions = results.map(([err, data], index) => {
                const token = keys[index].replace("sesion:", "");
                return{
                    token,
                    ...data,
                };
            });
            res.json({ total: sessions.length, sessions });
    }

     catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
