const { getOpenSearch } = require('../config/opensearch');
require("dotenv").config({ quiet: true });
const express = require("express");
const router = express.Router();
const {getValkey} = require("../config/valkey");

router.get('/buscar', async (req, res) => {
    try {
        const openSearch = getOpenSearch();
        const {texto, categoria, lat, lon, distancia} = req.query;

        let mustClauses = [];
        let filterClauses = [];

        if(texto){
            mustClauses.push({
                multi_match:{
                    query: texto,
                    fields: ["name^2", "description", "category", "place"]
                }
            });
        } else {
            mustClauses.push({match_all: {}});
        }


        if (categoria) {
            filterClauses.push({
                match: { category: categoria }
            });
        }

        if (lat && lon && distancia) {
            filterClauses.push({
                geo_distance: {
                    distance: `${distancia}km`,
                    location: {
                        lat: parseFloat(lat),
                        lon: parseFloat(lon)
                    }
                }
            });
        }

        const queryBody = {
            query: {
                bool: {
                    must: mustClauses,
                    filter: filterClauses
                }
            }
        };


        const resultados = await openSearch.search({
            index: 'actividades',
            body: queryBody
        });

        const actividades = resultados.body.hits.hits.map(hit => ({
            id: hit._id,
            ...hit._source
        }));

        const ids = actividades.map(act => `cupos_actividad:${act.id}`);

        if (ids.length > 0) {
            const valkey = getValkey(); 
            const cuposEnVivo = await valkey.mget(...ids);
            actividades.forEach((act, index) => {
            const cupoActual = cuposEnVivo[index];
            act.cuposDisponibles = cupoActual !== null ? parseInt(cupoActual, 10) : act.capacity;
    });
}

        res.json({ actividades });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
