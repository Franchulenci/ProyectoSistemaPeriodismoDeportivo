const { sql } = require('../config/database');
const { ErrorHttp } = require('../middlewares/errores');

// Verifica que exista un registro antes de relacionarlo (ej. que el equipo del partido exista).
// Los nombres de tabla/columna son constantes internas del código, nunca vienen del usuario.
async function exigirExiste(tabla, columna, id, mensaje) {
    const r = await new sql.Request()
        .input('id', sql.Int, id)
        .query(`SELECT 1 AS ok FROM ${tabla} WHERE ${columna} = @id`);

    if (r.recordset.length === 0) {
        throw new ErrorHttp(400, mensaje);
    }
}

module.exports = { exigirExiste };
