const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { validar, idDe } = require('../utils/validar');
const { exigirExiste } = require('../utils/db');

const REGLAS = {
    idEquipo: { tipo: 'entero', requerido: true, min: 1 },
    nombre: { tipo: 'texto', requerido: true, max: 100 },
    posicion: { tipo: 'enum', valores: ['Arquero', 'Defensor', 'Mediocampista', 'Delantero'] },
    numero: { tipo: 'entero', min: 1, max: 99 },
    fechaNacimiento: { tipo: 'fecha' },
    nacionalidad: { tipo: 'texto', max: 50 }
};

async function buscar(id) {
    const r = await sql.query`
        SELECT
            j.IdJugador,
            j.IdEquipo,
            e.Nombre AS Equipo,
            j.Nombre,
            j.Posicion,
            j.Numero,
            CONVERT(VARCHAR(10), j.FechaNacimiento, 23) AS FechaNacimiento,
            j.Nacionalidad
        FROM Jugadores j
        INNER JOIN Equipos e ON e.IdEquipo = j.IdEquipo
        WHERE j.IdJugador = ${id}
    `;

    return r.recordset[0];
}

// GET /jugadores?idEquipo=1
const listar = async (req, res) => {
    const idEquipo = req.query.idEquipo ? idDe(req.query.idEquipo, 'idEquipo') : null;

    const r = await sql.query`
        SELECT
            j.IdJugador,
            j.IdEquipo,
            e.Nombre AS Equipo,
            j.Nombre,
            j.Posicion,
            j.Numero,
            CONVERT(VARCHAR(10), j.FechaNacimiento, 23) AS FechaNacimiento,
            j.Nacionalidad
        FROM Jugadores j
        INNER JOIN Equipos e ON e.IdEquipo = j.IdEquipo
        WHERE (${idEquipo} IS NULL OR j.IdEquipo = ${idEquipo})
        ORDER BY e.Nombre, j.Numero, j.Nombre
    `;

    res.json(r.recordset);
};

// GET /jugadores/:id
const obtener = async (req, res) => {
    const jugador = await buscar(idDe(req.params.id));

    if (!jugador) {
        throw new ErrorHttp(404, 'Jugador no encontrado');
    }

    res.json(jugador);
};

// POST /jugadores
const crear = async (req, res) => {
    const d = validar(req.body, REGLAS);
    await exigirExiste('Equipos', 'IdEquipo', d.idEquipo, 'El equipo indicado no existe');

    const r = await sql.query`
        INSERT INTO Jugadores (IdEquipo, Nombre, Posicion, Numero, FechaNacimiento, Nacionalidad)
        OUTPUT INSERTED.IdJugador
        VALUES (${d.idEquipo}, ${d.nombre}, ${d.posicion}, ${d.numero}, ${d.fechaNacimiento}, ${d.nacionalidad})
    `;

    res.status(201).json(await buscar(r.recordset[0].IdJugador));
};

// PUT /jugadores/:id
const actualizar = async (req, res) => {
    const id = idDe(req.params.id);
    const actual = await buscar(id);

    if (!actual) {
        throw new ErrorHttp(404, 'Jugador no encontrado');
    }

    const d = validar(
        {
            idEquipo: actual.IdEquipo,
            nombre: actual.Nombre,
            posicion: actual.Posicion,
            numero: actual.Numero,
            fechaNacimiento: actual.FechaNacimiento,
            nacionalidad: actual.Nacionalidad,
            ...req.body
        },
        REGLAS
    );

    await exigirExiste('Equipos', 'IdEquipo', d.idEquipo, 'El equipo indicado no existe');

    await sql.query`
        UPDATE Jugadores
        SET IdEquipo = ${d.idEquipo},
            Nombre = ${d.nombre},
            Posicion = ${d.posicion},
            Numero = ${d.numero},
            FechaNacimiento = ${d.fechaNacimiento},
            Nacionalidad = ${d.nacionalidad}
        WHERE IdJugador = ${id}
    `;

    res.json(await buscar(id));
};

// DELETE /jugadores/:id  (sus eventos quedan sin jugador, no se pierden)
const eliminar = async (req, res) => {
    const id = idDe(req.params.id);

    const r = await sql.query`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        UPDATE Eventos SET IdJugador = NULL WHERE IdJugador = ${id};
        DELETE FROM Jugadores OUTPUT DELETED.IdJugador WHERE IdJugador = ${id};
        COMMIT TRANSACTION;
    `;

    if (!r.recordset || r.recordset.length === 0) {
        throw new ErrorHttp(404, 'Jugador no encontrado');
    }

    res.json({ mensaje: 'Jugador eliminado', IdJugador: id });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };
