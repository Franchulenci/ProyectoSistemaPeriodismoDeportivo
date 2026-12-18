const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { validar, idDe } = require('../utils/validar');
const { exigirExiste } = require('../utils/db');

const REGLAS = {
    idPartido: { tipo: 'entero', min: 1 },
    titulo: { tipo: 'texto', requerido: true, max: 150 },
    contenido: { tipo: 'texto', requerido: true, max: 10000 },
    autor: { tipo: 'texto', max: 100 }
};

async function buscar(id) {
    const r = await sql.query`
        SELECT
            IdNota,
            IdPartido,
            Titulo,
            Contenido,
            Autor,
            CONVERT(VARCHAR(19), Fecha, 126) AS Fecha
        FROM Notas
        WHERE IdNota = ${id}
    `;

    return r.recordset[0];
}

// GET /notas?idPartido=1
const listar = async (req, res) => {
    const idPartido = req.query.idPartido ? idDe(req.query.idPartido, 'idPartido') : null;

    const r = await sql.query`
        SELECT
            IdNota,
            IdPartido,
            Titulo,
            Contenido,
            Autor,
            CONVERT(VARCHAR(19), Fecha, 126) AS Fecha
        FROM Notas
        WHERE (${idPartido} IS NULL OR IdPartido = ${idPartido})
        ORDER BY Fecha DESC, IdNota DESC
    `;

    res.json(r.recordset);
};

// GET /notas/:id
const obtener = async (req, res) => {
    const nota = await buscar(idDe(req.params.id));

    if (!nota) {
        throw new ErrorHttp(404, 'Nota no encontrada');
    }

    res.json(nota);
};

// POST /notas
const crear = async (req, res) => {
    const d = validar(req.body, REGLAS);

    if (d.idPartido) {
        await exigirExiste('Partidos', 'IdPartido', d.idPartido, 'El partido indicado no existe');
    }

    const r = await sql.query`
        INSERT INTO Notas (IdPartido, Titulo, Contenido, Autor)
        OUTPUT INSERTED.IdNota
        VALUES (${d.idPartido}, ${d.titulo}, ${d.contenido}, ${d.autor})
    `;

    res.status(201).json(await buscar(r.recordset[0].IdNota));
};

// PUT /notas/:id
const actualizar = async (req, res) => {
    const id = idDe(req.params.id);
    const actual = await buscar(id);

    if (!actual) {
        throw new ErrorHttp(404, 'Nota no encontrada');
    }

    const d = validar(
        {
            idPartido: actual.IdPartido,
            titulo: actual.Titulo,
            contenido: actual.Contenido,
            autor: actual.Autor,
            ...req.body
        },
        REGLAS
    );

    if (d.idPartido) {
        await exigirExiste('Partidos', 'IdPartido', d.idPartido, 'El partido indicado no existe');
    }

    await sql.query`
        UPDATE Notas
        SET IdPartido = ${d.idPartido},
            Titulo = ${d.titulo},
            Contenido = ${d.contenido},
            Autor = ${d.autor}
        WHERE IdNota = ${id}
    `;

    res.json(await buscar(id));
};

// DELETE /notas/:id  (los artículos generados desde la nota se conservan)
const eliminar = async (req, res) => {
    const id = idDe(req.params.id);

    const r = await sql.query`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        UPDATE Articulos SET IdNota = NULL WHERE IdNota = ${id};
        DELETE FROM Notas OUTPUT DELETED.IdNota WHERE IdNota = ${id};
        COMMIT TRANSACTION;
    `;

    if (!r.recordset || r.recordset.length === 0) {
        throw new ErrorHttp(404, 'Nota no encontrada');
    }

    res.json({ mensaje: 'Nota eliminada', IdNota: id });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };
