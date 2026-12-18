// Lógica pura (sin base de datos) para la predicción simple de un partido.

const VENTAJA_LOCAL = 0.3; // puntos por partido extra para el que juega de local

const redondear = (n) => Math.round(n * 100) / 100;

// partidos = [{ GF, GC }, ...] (últimos partidos finalizados de un equipo)
function resumenForma(partidos) {
    const pj = partidos.length;

    // Sin historial usamos valores neutros para no devolver NaN
    if (pj === 0) {
        return {
            partidosAnalizados: 0,
            puntosPorPartido: 1,
            golesAFavorPorPartido: 1.2,
            golesEnContraPorPartido: 1.2,
            sinDatos: true
        };
    }

    let puntos = 0;
    let gf = 0;
    let gc = 0;

    for (const p of partidos) {
        gf += p.GF;
        gc += p.GC;
        if (p.GF > p.GC) puntos += 3;
        else if (p.GF === p.GC) puntos += 1;
    }

    return {
        partidosAnalizados: pj,
        puntosPorPartido: redondear(puntos / pj),
        golesAFavorPorPartido: redondear(gf / pj),
        golesEnContraPorPartido: redondear(gc / pj),
        sinDatos: false
    };
}

function calcularPrediccion(formaLocal, formaVisitante) {
    const diferencia = formaLocal.puntosPorPartido + VENTAJA_LOCAL - formaVisitante.puntosPorPartido;

    // Cuanto más parejos están, más probable es el empate
    const pEmpate = 0.3 * Math.exp(-Math.abs(diferencia) / 2);
    const cuotaLocal = 1 / (1 + Math.exp(-diferencia * 1.2));

    const local = Math.round((1 - pEmpate) * cuotaLocal * 100);
    const visitante = Math.round((1 - pEmpate) * (1 - cuotaLocal) * 100);
    const empate = 100 - local - visitante;

    // Resultado más probable
    let resultado = 'Local';
    let maximo = local;
    if (visitante > maximo) {
        resultado = 'Visitante';
        maximo = visitante;
    }
    if (empate > maximo) {
        resultado = 'Empate';
    }

    // Goles esperados: ataque propio combinado con la defensa rival
    const golesEsperadosLocal = (formaLocal.golesAFavorPorPartido + formaVisitante.golesEnContraPorPartido) / 2;
    const golesEsperadosVisitante = (formaVisitante.golesAFavorPorPartido + formaLocal.golesEnContraPorPartido) / 2;

    let gl = Math.round(golesEsperadosLocal);
    let gv = Math.round(golesEsperadosVisitante);

    // Que el marcador sugerido sea coherente con el resultado más probable
    if (resultado === 'Local' && gl <= gv) gl = gv + 1;
    if (resultado === 'Visitante' && gv <= gl) gv = gl + 1;
    if (resultado === 'Empate' && gl !== gv) {
        gl = gv = Math.round((golesEsperadosLocal + golesEsperadosVisitante) / 2);
    }

    return {
        probabilidades: { local, empate, visitante },
        pronostico: { resultado, marcador: `${gl}-${gv}` },
        golesEsperados: {
            local: redondear(golesEsperadosLocal),
            visitante: redondear(golesEsperadosVisitante)
        }
    };
}

module.exports = { resumenForma, calcularPrediccion, redondear };
