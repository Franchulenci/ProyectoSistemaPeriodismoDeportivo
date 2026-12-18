const { sql } = require('../config/database');
const { redondear } = require('../utils/prediccion');

async function resumenGeneral() {
    const r = await sql.query`
        SELECT
            (SELECT COUNT(*) FROM Equipos) AS Equipos,
            (SELECT COUNT(*) FROM Jugadores) AS Jugadores,
            (SELECT COUNT(*) FROM Partidos) AS Partidos,
            (SELECT COUNT(*) FROM Partidos WHERE Estado = 'Finalizado') AS PartidosFinalizados,
            (SELECT COUNT(*) FROM Partidos WHERE Estado = 'Programado') AS PartidosProgramados,
            (SELECT COALESCE(SUM(GolesLocal + GolesVisitante), 0) FROM Partidos WHERE Estado = 'Finalizado') AS GolesTotales,
            (SELECT COUNT(*) FROM Eventos WHERE Tipo = 'Amarilla') AS TarjetasAmarillas,
            (SELECT COUNT(*) FROM Eventos WHERE Tipo = 'Roja') AS TarjetasRojas,
            (SELECT COUNT(*) FROM Notas) AS Notas,
            (SELECT COUNT(*) FROM Articulos) AS Articulos
    `;

    const fila = r.recordset[0];
    fila.PromedioGolesPorPartido = fila.PartidosFinalizados > 0
        ? redondear(fila.GolesTotales / fila.PartidosFinalizados)
        : 0;

    return fila;
}

// Tabla de posiciones calculada con los partidos Finalizados (3 puntos victoria, 1 empate)
async function tablaPosiciones() {
    const r = await sql.query`
        WITH Resultados AS (
            SELECT IdLocal AS IdEquipo, GolesLocal AS GF, GolesVisitante AS GC
            FROM Partidos WHERE Estado = 'Finalizado'
            UNION ALL
            SELECT IdVisitante, GolesVisitante, GolesLocal
            FROM Partidos WHERE Estado = 'Finalizado'
        )
        SELECT
            e.IdEquipo,
            e.Nombre,
            COUNT(r.IdEquipo) AS PJ,
            SUM(CASE WHEN r.GF > r.GC THEN 1 ELSE 0 END) AS PG,
            SUM(CASE WHEN r.GF = r.GC THEN 1 ELSE 0 END) AS PE,
            SUM(CASE WHEN r.GF < r.GC THEN 1 ELSE 0 END) AS PP,
            COALESCE(SUM(r.GF), 0) AS GF,
            COALESCE(SUM(r.GC), 0) AS GC,
            COALESCE(SUM(r.GF - r.GC), 0) AS DG,
            SUM(CASE WHEN r.GF > r.GC THEN 3 WHEN r.GF = r.GC THEN 1 ELSE 0 END) AS Pts
        FROM Equipos e
        LEFT JOIN Resultados r ON r.IdEquipo = e.IdEquipo
        GROUP BY e.IdEquipo, e.Nombre
        ORDER BY Pts DESC, DG DESC, GF DESC, e.Nombre
    `;

    return r.recordset;
}

async function goleadores() {
    const r = await sql.query`
        SELECT TOP 10
            j.IdJugador,
            j.Nombre AS Jugador,
            e.Nombre AS Equipo,
            COUNT(*) AS Goles
        FROM Eventos ev
        INNER JOIN Jugadores j ON j.IdJugador = ev.IdJugador
        INNER JOIN Equipos e ON e.IdEquipo = j.IdEquipo
        WHERE ev.Tipo IN ('Gol', 'Penal')
        GROUP BY j.IdJugador, j.Nombre, e.Nombre
        ORDER BY Goles DESC, j.Nombre
    `;

    return r.recordset;
}

async function obtenerEstadisticas() {
    const [resumen, tabla, maximosGoleadores] = await Promise.all([
        resumenGeneral(),
        tablaPosiciones(),
        goleadores()
    ]);

    return {
        resumen,
        tablaPosiciones: tabla,
        goleadores: maximosGoleadores
    };
}

module.exports = { obtenerEstadisticas };
