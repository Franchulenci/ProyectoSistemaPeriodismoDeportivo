const { obtenerEstadisticas } = require('../services/estadisticasService');

// GET /estadisticas
const obtener = async (req, res) => {
    res.json(await obtenerEstadisticas());
};

module.exports = { obtener };
