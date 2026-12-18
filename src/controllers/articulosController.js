const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { idDe } = require('../utils/validar');
const { generarArticulo, buscarArticulo } = require('../services/articulosService');

// GET /articulos?idPartido=1
const listar = async (req, res) => {
    const idPartido = req.query.idPartido ? idDe(req.query.idPartido, 'idPartido') : null;

    const r = await sql.query`
        SELECT
            IdArticulo,
            IdNota,
            IdPartido,
            Titulo,
            Contenido,
            CONVERT(VARCHAR(19), FechaGeneracion, 126) AS FechaGeneracion
        FROM Articulos
        WHERE (${idPartido} IS NULL OR IdPartido = ${idPartido})
        ORDER BY FechaGeneracion DESC, IdArticulo DESC
    `;

    res.json(r.recordset);
};

// GET /articulos/:id
const obtener = async (req, res) => {
    const articulo = await buscarArticulo(idDe(req.params.id));

    if (!articulo) {
        throw new ErrorHttp(404, 'Artículo no encontrado');
    }

    res.json(articulo);
};

// POST /articulos/generar   body: { "idNota": 1 }  o  { "idPartido": 1 }
const generar = async (req, res) => {
    res.status(201).json(await generarArticulo(req.body));
};

// DELETE /articulos/:id
const eliminar = async (req, res) => {
    const id = idDe(req.params.id);

    const r = await sql.query`
        DELETE FROM Articulos OUTPUT DELETED.IdArticulo WHERE IdArticulo = ${id}
    `;

    if (!r.recordset || r.recordset.length === 0) {
        throw new ErrorHttp(404, 'Artículo no encontrado');
    }

    res.json({ mensaje: 'Artículo eliminado', IdArticulo: id });
};

module.exports = { listar, obtener, generar, eliminar };
