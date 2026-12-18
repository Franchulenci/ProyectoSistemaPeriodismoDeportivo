// Lógica pura (sin base de datos) para redactar un artículo a partir de un partido, sus eventos y sus notas.

const TIPOS_GOL = ['Gol', 'Penal', 'Gol en contra'];

// '2026-11-02T21:00:00' -> '02/11/2026 21:00'
function formatearFecha(iso) {
    if (!iso) return '';
    const [fecha, hora = ''] = String(iso).split('T');
    const [anio, mes, dia] = fecha.split('-');
    return `${dia}/${mes}/${anio}` + (hora ? ` ${hora.slice(0, 5)}` : '');
}

function lineaGol(e) {
    const quien = e.Jugador ? `${e.Jugador} (${e.Equipo})` : e.Equipo;
    const tipo = e.Tipo === 'Penal' ? 'Gol de penal' : e.Tipo;
    return `- ${e.Minuto}' ${tipo}: ${quien}`;
}

function redactarArticulo({ partido, eventos = [], notas }) {
    const parrafos = [];
    let titulo;

    if (partido) {
        const { Local, Visitante, GolesLocal, GolesVisitante, Estado, Estadio, Fecha } = partido;
        const lugar = Estadio ? ` en ${Estadio}` : '';

        if (Estado === 'Finalizado') {
            let frase;
            if (GolesLocal > GolesVisitante) frase = `triunfo de ${Local}`;
            else if (GolesLocal < GolesVisitante) frase = `${Visitante} se impuso como visitante`;
            else frase = 'igualdad';

            titulo = `${Local} ${GolesLocal} - ${GolesVisitante} ${Visitante}: ${frase}`;
            parrafos.push(
                `${Local} y ${Visitante} se enfrentaron el ${formatearFecha(Fecha)}${lugar} y el partido terminó ${GolesLocal} a ${GolesVisitante}.`
            );
        } else {
            titulo = `${Local} vs ${Visitante}: ${notas[0].Titulo}`;
            parrafos.push(
                `${Local} y ${Visitante} se miden el ${formatearFecha(Fecha)}${lugar}. Estado del partido: ${Estado}.`
            );
        }

        const goles = eventos.filter((e) => TIPOS_GOL.includes(e.Tipo));
        if (goles.length > 0) {
            parrafos.push(`Goles del partido:\n${goles.map(lineaGol).join('\n')}`);
        }

        const amarillas = eventos.filter((e) => e.Tipo === 'Amarilla').length;
        const rojas = eventos.filter((e) => e.Tipo === 'Roja').length;
        if (amarillas + rojas > 0) {
            parrafos.push(`Disciplina: ${amarillas} tarjeta(s) amarilla(s) y ${rojas} roja(s).`);
        }
    } else {
        titulo = notas[0].Titulo;
    }

    for (const n of notas) {
        const firma = n.Autor ? ` (por ${n.Autor})` : '';
        parrafos.push(`${n.Titulo}${firma}\n${n.Contenido}`);
    }

    return {
        titulo: titulo.slice(0, 200),
        contenido: parrafos.join('\n\n')
    };
}

module.exports = { redactarArticulo, formatearFecha };
