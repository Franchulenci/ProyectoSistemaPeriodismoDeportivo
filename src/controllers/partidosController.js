const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { validar, idDe } = require('../utils/validar');
const { exigirExiste } = require('../utils/db');
const { buscarPartido } = require('../services/partidosService');

const ESTADOS = ['Programado', 'En juego', 'Finalizado', 'Suspendido'];

const REGLAS = {
    idLocal: { tipo: 'entero', requerido: true, min: 1 },
    idVisitante: { tipo: 'entero', requerido: true, min: 1 },
    fecha: { tipo: 'fechahora', requerido: true },
    estadio: { tipo: 'texto', max: 100 },
    estado: { tipo: 'enum', valores: ESTADOS, defecto: 'Programado' },
    golesLocal: { tipo: 'entero', min: 0, max: 99 },
    golesVisitante: { tipo: 'entero', min: 0, max: 99 }
};

// Reglas que dependen de varios campos a la vez
function reglasDeNegocio(d) {
    const errores = [];

    if (d.idLocal === d.idVisitante) {
        errores.push('El equipo local y el visitante no pueden ser el mismo');
    }
    if ((d.golesLocal === null) !== (d.golesVisitante === null)) {
        errores.push('Indicá golesLocal y golesVisitante juntos (o ninguno)');
    }
    if (d.estado === 'Finalizado' && d.golesLocal === null) {
        errores.push('Un partido Finalizado necesita golesLocal y golesVisitante');
    }

    if (errores.length > 0) {
        throw new ErrorHttp(400, 'Datos inválidos', errores);
    }

    // Si está en juego y todavía no hay goles cargados, arranca 0 a 0
    if (d.estado === 'En juego' && d.golesLocal === null) {
        d.golesLocal = 0;
        d.golesVisitante = 0;
    }
}

// GET /partidos?estado=Finalizado&idEquipo=1
const listar = async (req, res) => {
    const estado = req.query.estado || null;
    const idEquipo = req.query.idEquipo ? idDe(req.query.idEquipo, 'idEquipo') : null;

    if (estado && !ESTADOS.includes(estado)) {
        throw new ErrorHttp(400, `estado debe ser uno de: ${ESTADOS.join(', ')}`);
    }

    const r = await sql.query`
        SELECT
            p.IdPartido,
            p.IdLocal,
            el.Nombre AS Local,
            p.IdVisitante,
            ev.Nombre AS Visitante,
            CONVERT(VARCHAR(19), p.Fecha, 126) AS Fecha,
            p.Estadio,
            p.Estado,
            p.GolesLocal,
            p.GolesVisitante
        FROM Partidos p
        INNER JOIN Equipos el ON el.IdEquipo = p.IdLocal
        INNER JOIN Equipos ev ON ev.IdEquipo = p.IdVisitante
        WHERE (${estado} IS NULL OR p.Estado = ${estado})
          AND (${idEquipo} IS NULL OR p.IdLocal = ${idEquipo} OR p.IdVisitante = ${idEquipo})
        ORDER BY p.Fecha DESC, p.IdPartido DESC
    `;

    res.json(r.recordset);
};

// GET /partidos/:id
const obtener = async (req, res) => {
    const partido = await buscarPartido(idDe(req.params.id));

    if (!partido) {
        throw new ErrorHttp(404, 'Partido no encontrado');
    }

    res.json(partido);
};

// POST /partidos
const crear = async (req, res) => {
    const d = validar(req.body, REGLAS);
    reglasDeNegocio(d);

    await exigirExiste('Equipos', 'IdEquipo', d.idLocal, 'El equipo local no existe');
    await exigirExiste('Equipos', 'IdEquipo', d.idVisitante, 'El equipo visitante no existe');

    const r = await sql.query`
        INSERT INTO Partidos (IdLocal, IdVisitante, Fecha, Estadio, Estado, GolesLocal, GolesVisitante)
        OUTPUT INSERTED.IdPartido
        VALUES (${d.idLocal}, ${d.idVisitante}, ${d.fecha}, ${d.estadio}, ${d.estado}, ${d.golesLocal}, ${d.golesVisitante})
    `;

    res.status(201).json(await buscarPartido(r.recordset[0].IdPartido));
};

// PUT /partidos/:id  (los campos que no se envían se mantienen)
const actualizar = async (req, res) => {
    const id = idDe(req.params.id);
    const actual = await buscarPartido(id);

    if (!actual) {
        throw new ErrorHttp(404, 'Partido no encontrado');
    }

    const d = validar(
        {
            idLocal: actual.IdLocal,
            idVisitante: actual.IdVisitante,
            fecha: actual.Fecha,
            estadio: actual.Estadio,
            estado: actual.Estado,
            golesLocal: actual.GolesLocal,
            golesVisitante: actual.GolesVisitante,
            ...req.body
        },
        REGLAS
    );
    reglasDeNegocio(d);

    await exigirExiste('Equipos', 'IdEquipo', d.idLocal, 'El equipo local no existe');
    await exigirExiste('Equipos', 'IdEquipo', d.idVisitante, 'El equipo visitante no existe');

    await sql.query`
        UPDATE Partidos
        SET IdLocal = ${d.idLocal},
            IdVisitante = ${d.idVisitante},
            Fecha = ${d.fecha},
            Estadio = ${d.estadio},
            Estado = ${d.estado},
            GolesLocal = ${d.golesLocal},
            GolesVisitante = ${d.golesVisitante}
        WHERE IdPartido = ${id}
    `;

    res.json(await buscarPartido(id));
};

// DELETE /partidos/:id
// Sus eventos se borran en cascada; las notas y artículos se conservan sin partido asociado.
const eliminar = async (req, res) => {
    const id = idDe(req.params.id);

    const r = await sql.query`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;
        UPDATE Notas SET IdPartido = NULL WHERE IdPartido = ${id};
        UPDATE Articulos SET IdPartido = NULL WHERE IdPartido = ${id};
        DELETE FROM Partidos WHERE IdPartido = ${id};
        SELECT @@ROWCOUNT AS Borrados;
        COMMIT TRANSACTION;
    `;

    if (!r.recordset || r.recordset.length === 0 || r.recordset[0].Borrados === 0) {
        throw new ErrorHttp(404, 'Partido no encontrado');
    }

    res.json({ mensaje: 'Partido eliminado', IdPartido: id });
};

module.exports = { listar, obtener, crear, actualizar, eliminar };
