const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { validar, idDe } = require('../utils/validar');

const REGLAS = {
    nombre: { tipo: 'texto', requerido: true, max: 100 },
    escudo: { tipo: 'texto', max: 255 },
    pais: { tipo: 'texto', requerido: true, max: 50 },
    ciudad: { tipo: 'texto', max: 100 },
    formacion: { tipo: 'texto', max: 20 }
};

async function buscar(id) {
    const r = await sql.query`
        SELECT IdEquipo, Nombre, Escudo, [País] AS Pais, Ciudad, Formacion
        FROM Equipos
        WHERE IdEquipo = ${id}
    `;

    return r.recordset[0];
}

// GET /equipos?pais=Argentina&nombre=river
const listar = async (req, res) => {
    const pais = req.query.pais || null;
    const nombre = req.query.nombre || null;

    const r = await sql.query`
        SELECT IdEquipo, Nombre, Escudo, [País] AS Pais, Ciudad, Formacion
        FROM Equipos
        WHERE (${pais} IS NULL OR [País] = ${pais})
          AND (${nombre} IS NULL OR Nombre LIKE '%' + ${nombre} + '%')
        ORDER BY Nombre
    `;

    res.json(r.recordset);
};

// GET /equipos/:id
const obtener = async (req, res) => {
    const equipo = await buscar(idDe(req.params.id));

    if (!equipo) {
        throw new ErrorHttp(404, 'Equipo no encontrado');
    }

    res.json(equipo);
};

// POST /equipos
const crear = async (req, res) => {
    const d = validar(req.body, REGLAS);

    const r = await sql.query`
        INSERT INTO Equipos (Nombre, Escudo, [País], Ciudad, Formacion)
        OUTPUT INSERTED.IdEquipo
        VALUES (${d.nombre}, ${d.escudo}, ${d.pais}, ${d.ciudad}, ${d.formacion})
    `;

    res.status(201).json(await buscar(r.recordset[0].IdEquipo));
};

// PUT /equipos/:id  (los campos que no se envían se mantienen)
const actualizar = async (req, res) => {
    const id = idDe(req.params.id);
    const actual = await buscar(id);

    if (!actual) {
        throw new ErrorHttp(404, 'Equipo no encontrado');
    }

    const d = validar(
        {
            nombre: actual.Nombre,
            escudo: actual.Escudo,
            pais: actual.Pais,
            ciudad: actual.Ciudad,
            formacion: actual.Formacion,
            ...req.body
        },
        REGLAS
    );

    await sql.query`
        UPDATE Equipos
        SET Nombre = ${d.nombre},
            Escudo = ${d.escudo},
            [País] = ${d.pais},
            Ciudad = ${d.ciudad},
            Formacion = ${d.formacion}
        WHERE IdEquipo = ${id}
    `;

    res.json(await buscar(id));
};

// DELETE /equipos/:id  (falla con 409 si el equipo tiene jugadores, partidos o eventos)
const eliminar = async (req, res) => {
    const id = idDe(req.params.id);

    const r = await sql.query`
        DELETE FROM Equipos
        OUTPUT DELETED.IdEquipo
        WHERE IdEquipo = ${id}
    `;

    if (!r.recordset || r.recordset.length === 0) {
        throw new ErrorHttp(404, 'Equipo no encontrado');
    }

    res.json({ mensaje: 'Equipo eliminado', IdEquipo: id });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };
