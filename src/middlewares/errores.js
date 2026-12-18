// Error "esperado" con código HTTP. Se lanza con: throw new ErrorHttp(404, 'No encontrado')
class ErrorHttp extends Error {
    constructor(status, mensaje, detalles) {
        super(mensaje);
        this.status = status;
        this.detalles = detalles;
    }
}

function noEncontrado(req, res) {
    res.status(404).json({
        error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
}

// Express 5 manda acá cualquier error (incluso de funciones async) sin necesidad de try/catch en cada controller.
// eslint-disable-next-line no-unused-vars
function manejarErrores(err, req, res, next) {
    if (err instanceof ErrorHttp) {
        const respuesta = { error: err.message };
        if (err.detalles) respuesta.detalles = err.detalles;
        return res.status(err.status).json(respuesta);
    }

    // JSON mal formado en el body
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
    }

    // Errores de SQL Server
    const numero = err.number ?? err.originalError?.info?.number;

    if (numero === 547) {
        return res.status(409).json({
            error: 'Operación no permitida: el registro está relacionado con otros datos o viola una restricción de la base de datos'
        });
    }

    if (numero === 2627 || numero === 2601) {
        return res.status(409).json({ error: 'Ya existe un registro con esos datos' });
    }

    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { ErrorHttp, noEncontrado, manejarErrores };
