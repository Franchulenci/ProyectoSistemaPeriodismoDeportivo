// Pruebas de la lógica que no depende de la base de datos.  Ejecutar con:  npm test
const assert = require('node:assert/strict');

const { validar, idDe, normalizarFecha } = require('../src/utils/validar');
const { redactarArticulo, formatearFecha } = require('../src/utils/redaccion');
const { resumenForma, calcularPrediccion } = require('../src/utils/prediccion');

let pruebas = 0;
function prueba(nombre, fn) {
    fn();
    pruebas++;
    console.log(`  ok  ${nombre}`);
}

function lanza400(fn, textoEsperado) {
    try {
        fn();
    } catch (e) {
        assert.equal(e.status, 400);
        if (textoEsperado) assert.ok(JSON.stringify(e.detalles || e.message).includes(textoEsperado), `falta "${textoEsperado}" en ${JSON.stringify(e.detalles || e.message)}`);
        return;
    }
    assert.fail('debía lanzar un error 400');
}

console.log('validar');

prueba('acepta datos correctos y limpia espacios', () => {
    const d = validar({ nombre: '  River  ', numero: '9' }, {
        nombre: { tipo: 'texto', requerido: true, max: 50 },
        numero: { tipo: 'entero', min: 1, max: 99 },
        ciudad: { tipo: 'texto' }
    });
    assert.deepEqual(d, { nombre: 'River', numero: 9, ciudad: null });
});

prueba('devuelve todos los errores juntos', () => {
    lanza400(() => validar({}, {
        a: { tipo: 'texto', requerido: true },
        b: { tipo: 'entero', requerido: true }
    }), 'b es obligatorio');
});

prueba('rechaza enteros fuera de rango y enum inválido', () => {
    lanza400(() => validar({ n: 100 }, { n: { tipo: 'entero', max: 99 } }), 'menor o igual');
    lanza400(() => validar({ p: 'Director' }, { p: { tipo: 'enum', valores: ['Arquero', 'Defensor'] } }), 'uno de');
});

prueba('usa valor por defecto cuando falta el campo', () => {
    const d = validar({}, { estado: { tipo: 'enum', valores: ['Programado'], defecto: 'Programado' } });
    assert.equal(d.estado, 'Programado');
});

prueba('body undefined no rompe (Express 5 sin body)', () => {
    lanza400(() => validar(undefined, { a: { tipo: 'texto', requerido: true } }), 'a es obligatorio');
});

prueba('fechas: normaliza y rechaza fechas que no existen', () => {
    assert.equal(normalizarFecha('2026-12-20T21:00', true), '2026-12-20T21:00:00');
    assert.equal(normalizarFecha('2026-12-20 21:00:30', true), '2026-12-20T21:00:30');
    assert.equal(normalizarFecha('2026-12-20', false), '2026-12-20');
    assert.equal(normalizarFecha('2026-02-30', false), null);
    assert.equal(normalizarFecha('2026-13-01', false), null);
    assert.equal(normalizarFecha('20/12/2026', false), null);
    assert.equal(normalizarFecha('2026-12-20T25:00:00', true), null);
});

prueba('idDe valida ids de la URL', () => {
    assert.equal(idDe('7'), 7);
    lanza400(() => idDe('abc'));
    lanza400(() => idDe('0'));
    lanza400(() => idDe('1.5'));
});

console.log('redacción de artículos');

const partidoFinal = {
    Local: 'River Plate',
    Visitante: 'Boca Juniors',
    GolesLocal: 2,
    GolesVisitante: 1,
    Estado: 'Finalizado',
    Estadio: 'Estadio Monumental',
    Fecha: '2026-11-02T21:00:00'
};
const eventos = [
    { Tipo: 'Gol', Minuto: 15, Jugador: 'Nicolás Herrera', Equipo: 'River Plate' },
    { Tipo: 'Amarilla', Minuto: 55, Jugador: 'Lucas Benítez', Equipo: 'Boca Juniors' },
    { Tipo: 'Penal', Minuto: 80, Jugador: null, Equipo: 'River Plate' }
];
const notas = [{ Titulo: 'River ganó', Contenido: 'Buen partido.', Autor: 'Redacción' }];

prueba('título y cuerpo de un partido finalizado', () => {
    const { titulo, contenido } = redactarArticulo({ partido: partidoFinal, eventos, notas });
    assert.equal(titulo, 'River Plate 2 - 1 Boca Juniors: triunfo de River Plate');
    assert.ok(contenido.includes('se enfrentaron el 02/11/2026 21:00 en Estadio Monumental'));
    assert.ok(contenido.includes("- 15' Gol: Nicolás Herrera (River Plate)"));
    assert.ok(contenido.includes("- 80' Gol de penal: River Plate"));
    assert.ok(contenido.includes('1 tarjeta(s) amarilla(s) y 0 roja(s)'));
    assert.ok(contenido.includes('River ganó (por Redacción)'));
});

prueba('empate y victoria visitante', () => {
    assert.ok(redactarArticulo({ partido: { ...partidoFinal, GolesLocal: 1 }, notas }).titulo.endsWith('igualdad'));
    assert.ok(redactarArticulo({ partido: { ...partidoFinal, GolesLocal: 0 }, notas }).titulo.includes('se impuso como visitante'));
});

prueba('partido no finalizado y nota sin partido', () => {
    const a = redactarArticulo({ partido: { ...partidoFinal, Estado: 'Programado' }, notas });
    assert.equal(a.titulo, 'River Plate vs Boca Juniors: River ganó');
    assert.equal(redactarArticulo({ partido: null, notas }).titulo, 'River ganó');
});

prueba('formatearFecha', () => {
    assert.equal(formatearFecha('2026-11-02T21:00:00'), '02/11/2026 21:00');
    assert.equal(formatearFecha('2026-11-02'), '02/11/2026');
});

console.log('predicciones');

prueba('resumenForma sin partidos devuelve valores neutros', () => {
    const f = resumenForma([]);
    assert.equal(f.sinDatos, true);
    assert.equal(f.puntosPorPartido, 1);
});

prueba('resumenForma calcula puntos y goles', () => {
    const f = resumenForma([{ GF: 2, GC: 1 }, { GF: 1, GC: 1 }, { GF: 0, GC: 3 }]);
    assert.equal(f.partidosAnalizados, 3);
    assert.equal(f.puntosPorPartido, 1.33); // (3 + 1 + 0) / 3
    assert.equal(f.golesAFavorPorPartido, 1);
    assert.equal(f.golesEnContraPorPartido, 1.67);
});

prueba('el favorito tiene más probabilidad y todo suma 100', () => {
    const fuerte = { puntosPorPartido: 2.6, golesAFavorPorPartido: 2.4, golesEnContraPorPartido: 0.6 };
    const debil = { puntosPorPartido: 0.4, golesAFavorPorPartido: 0.6, golesEnContraPorPartido: 2.2 };

    const a = calcularPrediccion(fuerte, debil);
    assert.ok(a.probabilidades.local > a.probabilidades.visitante);
    assert.equal(a.probabilidades.local + a.probabilidades.empate + a.probabilidades.visitante, 100);
    assert.equal(a.pronostico.resultado, 'Local');
    const [gl, gv] = a.pronostico.marcador.split('-').map(Number);
    assert.ok(gl > gv, 'el marcador debe ser coherente con el resultado');

    const b = calcularPrediccion(debil, fuerte);
    assert.equal(b.pronostico.resultado, 'Visitante');
    const [gl2, gv2] = b.pronostico.marcador.split('-').map(Number);
    assert.ok(gv2 > gl2);
});

prueba('equipos parejos: la ventaja de local inclina la balanza y el empate pesa más', () => {
    const igual = { puntosPorPartido: 1.5, golesAFavorPorPartido: 1.3, golesEnContraPorPartido: 1.3 };
    const r = calcularPrediccion(igual, igual);
    assert.ok(r.probabilidades.local > r.probabilidades.visitante);
    assert.ok(r.probabilidades.empate >= 25);
    assert.equal(r.probabilidades.local + r.probabilidades.empate + r.probabilidades.visitante, 100);
});

console.log(`\n${pruebas} pruebas OK`);
