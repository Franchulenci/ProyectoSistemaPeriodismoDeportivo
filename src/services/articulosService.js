const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { idDe } = require('../utils/validar');
const { buscarPartido, eventosDePartido } = require('./partidosService');
const { redactarArticulo } = require('../utils/redaccion');

const vacio = (v) => v === undefined || v === null || v === '';

// Genera y guarda un artículo a partir de una nota (idNota) o de todas las notas de un partido (idPartido)
async function generarArticulo(body) {
    const datos = body && typeof body === 'object' ? body : {};
    const idNota = vacio(datos.idNota) ? null : idDe(datos.idNota, 'idNota');
    const idPartidoPedido = vacio(datos.idPartido) ? null : idDe(datos.idPartido, 'idPartido');

    if (!idNota && !idPartidoPedido) {
        throw new ErrorHttp(400, 'Indicá idNota o idPartido para generar el artículo');
    }

    let notas;
    let idPartido;

    if (idNota) {
        const r = await sql.query`
            SELECT IdNota, IdPartido, Titulo, Contenido, Autor FROM Notas WHERE IdNota = ${idNota}
        `;
        if (r.recordset.length === 0) {
            throw new ErrorHttp(404, 'La nota no existe');
        }
        notas = r.recordset;
        idPartido = notas[0].IdPartido;
    } else {
        const partido = await buscarPartido(idPartidoPedido);
        if (!partido) {
            throw new ErrorHttp(404, 'El partido no existe');
        }
        const r = await sql.query`
            SELECT IdNota, IdPartido, Titulo, Contenido, Autor
            FROM Notas WHERE IdPartido = ${idPartidoPedido} ORDER BY Fecha, IdNota
        `;
        if (r.recordset.length === 0) {
            throw new ErrorHttp(400, 'El partido no tiene notas para generar un artículo');
        }
        notas = r.recordset;
        idPartido = idPartidoPedido;
    }

    let partido = null;
    let eventos = [];
    if (idPartido) {
        partido = await buscarPartido(idPartido);
        eventos = await eventosDePartido(idPartido);
    }

    const { titulo, contenido } = redactarArticulo({ partido, eventos, notas });

    const insertado = await sql.query`
        INSERT INTO Articulos (IdNota, IdPartido, Titulo, Contenido)
        OUTPUT INSERTED.IdArticulo
        VALUES (${idNota}, ${idPartido}, ${titulo}, ${contenido})
    `;

    return buscarArticulo(insertado.recordset[0].IdArticulo);
}

async function buscarArticulo(id) {
    const r = await sql.query`
        SELECT
            IdArticulo,
            IdNota,
            IdPartido,
            Titulo,
            Contenido,
            CONVERT(VARCHAR(19), FechaGeneracion, 126) AS FechaGeneracion
        FROM Articulos
        WHERE IdArticulo = ${id}
    `;

    return r.recordset[0];
}

module.exports = { generarArticulo, buscarArticulo };
