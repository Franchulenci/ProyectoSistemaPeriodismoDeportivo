const { sql } = require('../config/database');

// Devuelve un partido con los nombres de los equipos (o undefined si no existe)
async function buscarPartido(id) {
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
        WHERE p.IdPartido = ${id}
    `;

    return r.recordset[0];
}

// Eventos de un partido ordenados por minuto
async function eventosDePartido(idPartido) {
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
        WHERE e.IdPartido = ${idPartido}
        ORDER BY e.Minuto, e.IdEvento
    `;

    return r.recordset;
}

module.exports = { buscarPartido, eventosDePartido };
