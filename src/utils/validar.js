const { ErrorHttp } = require('../middlewares/errores');

// Acepta 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:mm[:ss]' (también con espacio en vez de T).
// Devuelve el texto normalizado o null si la fecha no existe (ej. 2026-02-30).
function normalizarFecha(valor, conHora) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(valor).trim());
    if (!m) return null;

    const [, anio, mes, dia, hh = '00', mm = '00', ss = '00'] = m;
    const iso = `${anio}-${mes}-${dia}T${hh}:${mm}:${ss}`;
    const d = new Date(`${iso}Z`);

    if (isNaN(d.getTime()) || d.toISOString().slice(0, 19) !== iso) return null;

    return conHora ? iso : `${anio}-${mes}-${dia}`;
}

// Valida y limpia un body según unas reglas. Si hay errores lanza un 400 con la lista completa.
// reglas = { campo: { tipo: 'texto'|'entero'|'fecha'|'fechahora'|'enum', requerido, max, min, valores, defecto } }
function validar(datos, reglas) {
    const origen = datos && typeof datos === 'object' ? datos : {};
    const limpio = {};
    const errores = [];

    for (const [campo, r] of Object.entries(reglas)) {
        const v = origen[campo];
        const vacio = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

        if (vacio) {
            if (r.requerido) errores.push(`${campo} es obligatorio`);
            limpio[campo] = r.defecto !== undefined ? r.defecto : null;
            continue;
        }

        switch (r.tipo) {
            case 'texto': {
                if (typeof v !== 'string') {
                    errores.push(`${campo} debe ser un texto`);
                    break;
                }
                const t = v.trim();
                if (t.length > (r.max || 255)) {
                    errores.push(`${campo} no puede superar ${r.max || 255} caracteres`);
                    break;
                }
                limpio[campo] = t;
                break;
            }
            case 'entero': {
                const n = typeof v === 'number' ? v : Number(v);
                if (!Number.isInteger(n)) {
                    errores.push(`${campo} debe ser un número entero`);
                    break;
                }
                if (r.min !== undefined && n < r.min) {
                    errores.push(`${campo} debe ser mayor o igual a ${r.min}`);
                    break;
                }
                if (r.max !== undefined && n > r.max) {
                    errores.push(`${campo} debe ser menor o igual a ${r.max}`);
                    break;
                }
                limpio[campo] = n;
                break;
            }
            case 'fecha':
            case 'fechahora': {
                const f = normalizarFecha(v, r.tipo === 'fechahora');
                if (!f) {
                    errores.push(
                        `${campo} debe ser una fecha válida (${r.tipo === 'fechahora' ? 'YYYY-MM-DDTHH:mm:ss' : 'YYYY-MM-DD'})`
                    );
                    break;
                }
                limpio[campo] = f;
                break;
            }
            case 'enum': {
                if (!r.valores.includes(v)) {
                    errores.push(`${campo} debe ser uno de: ${r.valores.join(', ')}`);
                    break;
                }
                limpio[campo] = v;
                break;
            }
            default:
                limpio[campo] = v;
        }
    }

    if (errores.length > 0) {
        throw new ErrorHttp(400, 'Datos inválidos', errores);
    }

    return limpio;
}

// Valida un id que viene por la URL (/equipos/:id) o por query (?idPartido=3)
function idDe(valor, nombre = 'id') {
    const n = Number(valor);
    if (!Number.isInteger(n) || n <= 0) {
        throw new ErrorHttp(400, `${nombre} inválido: debe ser un número entero positivo`);
    }
    return n;
}

module.exports = { validar, idDe, normalizarFecha };
