const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { validar, idDe } = require('../utils/validar');
const { buscarPartido } = require('../services/partidosService');

const TIPOS = ['Gol', 'Penal', 'Gol en contra', 'Amarilla', 'Roja', 'Cambio'];
const TIPOS_GOL = ['Gol', 'Penal', 'Gol en contra'];

const REGLAS = {
    idPartido: { tipo: 'entero', requerido: true, min: 1 },
    idEquipo: { tipo: 'entero', requerido: true, min: 1 },
    idJugador: { tipo: 'entero', min: 1 },
    tipo: { tipo: 'enum', requerido: true, valores: TIPOS },
    minuto: { tipo: 'entero', requerido: true, min: 0, max: 130 },
    descripcion: { tipo: 'texto', max: 255 }
};

async function buscarEvento(id) {
    const r = await sql.query`
        SELECT
            e.IdEvento,
            e.IdPartido,
            e.IdEquipo,
            q.Nombre AS Equipo,
            e.IdJugador,
            j.Nombre AS Jugador,
            e.Tipo,
            e.Minuto,
            e.Descripcion
        FROM Eventos e
        INNER JOIN Equipos q ON q.IdEquipo = e.IdEquipo
        LEFT JOIN Jugadores j ON j.IdJugador = e.IdJugador
        WHERE e.IdEvento = ${id}
    `;

    return r.recordset[0];
}

// GET /eventos?idPartido=1   (sin idPartido devuelve todos)
const listar = async (req, res) => {
    const idPartido = req.query.idPartido ? idDe(req.query.idPartido, 'idPartido') : null;

    const r = await sql.query`
        SELECT
            e.IdEvento,
            e.IdPartido,
            e.IdEquipo,
            q.Nombre AS Equipo,
            e.IdJugador,
            j.Nombre AS Jugador,
            e.Tipo,
            e.Minuto,
            e.Descripcion
        FROM Eventos e
        INNER JOIN Equipos q ON q.IdEquipo = e.IdEquipo
        LEFT JOIN Jugadores j ON j.IdJugador = e.IdJugador
        WHERE (${idPartido} IS NULL OR e.IdPartido = ${idPartido})
        ORDER BY e.IdPartido, e.Minuto, e.IdEvento
    `;

    res.json(r.recordset);
};

// POST /eventos
// Impacta en la base de datos en una sola transacción:
//   1) inserta el evento
//   2) si es un gol (Gol, Penal o Gol en contra) suma al marcador del partido
//   3) si el partido estaba Programado lo pasa a "En juego"
const crear = async (req, res) => {
    const d = validar(req.body, REGLAS);

    const partido = await buscarPartido(d.idPartido);
    if (!partido) {
        throw new ErrorHttp(404, 'El partido no existe');
    }
    if (partido.Estado === 'Finalizado') {
        throw new ErrorHttp(
            409,
            'El partido está Finalizado: no se pueden agregar eventos (cambiá su estado con PUT /partidos/:id)'
        );
    }
    if (d.idEquipo !== partido.IdLocal && d.idEquipo !== partido.IdVisitante) {
        throw new ErrorHttp(400, 'El equipo del evento no juega este partido');
    }

    if (d.idJugador) {
        const j = await sql.query`SELECT IdEquipo FROM Jugadores WHERE IdJugador = ${d.idJugador}`;
        if (j.recordset.length === 0) {
            throw new ErrorHttp(400, 'El jugador indicado no existe');
        }
        if (j.recordset[0].IdEquipo !== d.idEquipo) {
            throw new ErrorHttp(400, 'El jugador no pertenece al equipo indicado');
        }
    }

    // ¿A quién le suma el gol? En un gol en contra suma el rival del equipo del evento.
    let sumaLocal = 0;
    let sumaVisitante = 0;
    if (TIPOS_GOL.includes(d.tipo)) {
        const anotaLocal = d.tipo === 'Gol en contra' ? d.idEquipo === partido.IdVisitante : d.idEquipo === partido.IdLocal;
        if (anotaLocal) sumaLocal = 1;
        else sumaVisitante = 1;
    }

    const transaccion = new sql.Transaction();
    await transaccion.begin();

    let idEvento;
    try {
        const insertado = await new sql.Request(transaccion)
            .input('idPartido', sql.Int, d.idPartido)
            .input('idEquipo', sql.Int, d.idEquipo)
            .input('idJugador', sql.Int, d.idJugador)
            .input('tipo', sql.NVarChar(20), d.tipo)
            .input('minuto', sql.Int, d.minuto)
            .input('descripcion', sql.NVarChar(255), d.descripcion)
            .query(`
                INSERT INTO Eventos (IdPartido, IdEquipo, IdJugador, Tipo, Minuto, Descripcion)
                OUTPUT INSERTED.IdEvento
                VALUES (@idPartido, @idEquipo, @idJugador, @tipo, @minuto, @descripcion)
            `);

        idEvento = insertado.recordset[0].IdEvento;

        await new sql.Request(transaccion)
            .input('idPartido', sql.Int, d.idPartido)
            .input('sumaLocal', sql.Int, sumaLocal)
            .input('sumaVisitante', sql.Int, sumaVisitante)
            .query(`
                UPDATE Partidos
                SET GolesLocal = ISNULL(GolesLocal, 0) + @sumaLocal,
                    GolesVisitante = ISNULL(GolesVisitante, 0) + @sumaVisitante,
                    Estado = CASE WHEN Estado = 'Programado' THEN 'En juego' ELSE Estado END
                WHERE IdPartido = @idPartido
            `);

        await transaccion.commit();
    } catch (error) {
        try {
            await transaccion.rollback();
        } catch (_) {
            // si la transacción ya estaba abortada no hay nada más que deshacer
        }
        throw error;
    }

    res.status(201).json({
        evento: await buscarEvento(idEvento),
        partido: await buscarPartido(d.idPartido)
    });
};

module.exports = { listar, crear };
