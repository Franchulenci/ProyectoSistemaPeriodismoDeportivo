const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');
const { buscarPartido } = require('./partidosService');
const { resumenForma, calcularPrediccion } = require('../utils/prediccion');

// Últimos 5 partidos finalizados del equipo (sin contar el partido que se está prediciendo)
async function ultimosPartidos(idEquipo, idPartido) {
    const r = await sql.query`
        SELECT TOP 5
            CASE WHEN IdLocal = ${idEquipo} THEN GolesLocal ELSE GolesVisitante END AS GF,
            CASE WHEN IdLocal = ${idEquipo} THEN GolesVisitante ELSE GolesLocal END AS GC
        FROM Partidos
        WHERE Estado = 'Finalizado'
          AND IdPartido <> ${idPartido}
          AND (IdLocal = ${idEquipo} OR IdVisitante = ${idEquipo})
        ORDER BY Fecha DESC
    `;

    return r.recordset;
}

// Historial de cruces directos, visto desde el equipo "a"
async function historialDirecto(a, b, idPartido) {
    const r = await sql.query`
        SELECT IdLocal, GolesLocal, GolesVisitante
        FROM Partidos
        WHERE Estado = 'Finalizado'
          AND IdPartido <> ${idPartido}
          AND ((IdLocal = ${a} AND IdVisitante = ${b}) OR (IdLocal = ${b} AND IdVisitante = ${a}))
    `;

    let victoriasA = 0;
    let empates = 0;
    let victoriasB = 0;

    for (const p of r.recordset) {
        const golesA = p.IdLocal === a ? p.GolesLocal : p.GolesVisitante;
        const golesB = p.IdLocal === a ? p.GolesVisitante : p.GolesLocal;
        if (golesA > golesB) victoriasA++;
        else if (golesA < golesB) victoriasB++;
        else empates++;
    }

    return { partidos: r.recordset.length, victoriasLocal: victoriasA, empates, victoriasVisitante: victoriasB };
}

async function predecir(idPartido) {
    const partido = await buscarPartido(idPartido);
    if (!partido) {
        throw new ErrorHttp(404, 'Partido no encontrado');
    }

    const [partidosLocal, partidosVisitante, directo] = await Promise.all([
        ultimosPartidos(partido.IdLocal, idPartido),
        ultimosPartidos(partido.IdVisitante, idPartido),
        historialDirecto(partido.IdLocal, partido.IdVisitante, idPartido)
    ]);

    const formaLocal = resumenForma(partidosLocal);
    const formaVisitante = resumenForma(partidosVisitante);
    const prediccion = calcularPrediccion(formaLocal, formaVisitante);

    const pocosDatos = formaLocal.partidosAnalizados < 3 || formaVisitante.partidosAnalizados < 3;

    return {
        partido,
        local: { equipo: partido.Local, forma: formaLocal },
        visitante: { equipo: partido.Visitante, forma: formaVisitante },
        historialDirecto: directo,
        ...prediccion,
        nota: pocosDatos
            ? 'Hay pocos partidos finalizados de alguno de los equipos: la predicción es poco confiable.'
            : 'Predicción estadística simple basada en los últimos 5 partidos finalizados de cada equipo y la ventaja de local.'
    };
}

module.exports = { predecir };
