const sql = require('mssql');
require('dotenv').config();

const config = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT) || 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// Abre el pool de conexiones global. Después se usa sql.query`...` en todo el proyecto.
async function conectarDB() {
    await sql.connect(config);
    console.log('✅ Conectado a SQL Server');
}

module.exports = {
    sql,
    conectarDB
};
