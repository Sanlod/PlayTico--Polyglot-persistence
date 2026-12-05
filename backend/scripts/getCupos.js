const { getValkey } = require("../../config/valkey");

async function getCupos(idActividad) {
    const valkey = getValkey();
    const cupos = await valkey.get(`cupos_actividad:${idActividad}`);
    return cupos;
}

module.exports = { getCupos };