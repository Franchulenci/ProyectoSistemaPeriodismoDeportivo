const { idDe } = require('../utils/validar');
const { predecir } = require('../services/prediccionesService');

// GET /predicciones/:idPartido
const obtener = async (req, res) => {
    res.json(await predecir(idDe(req.params.idPartido, 'idPartido')));
};

module.exports = { obtener };
