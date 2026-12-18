require('dotenv').config();

const app = require('./app');
const { conectarDB } = require('./config/database');

const PORT = process.env.PORT || 3000;

// Primero nos conectamos a la base y recién después abrimos el servidor.
// Si la base no responde, la API no arranca (así no hay endpoints "rotos").
conectarDB()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`🚀 API Matchpoint corriendo en http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error('❌ No se pudo conectar a la base de datos:');
        console.error(error.message);
        process.exit(1);
    });
