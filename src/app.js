const path = require('path');
const express = require('express');

const cors = require('./middlewares/cors');
const { noEncontrado, manejarErrores } = require('./middlewares/errores');

const equiposRoutes = require('./routes/equiposRoutes');
const jugadoresRoutes = require('./routes/jugadoresRoutes');
const partidosRoutes = require('./routes/partidosRoutes');
const eventosRoutes = require('./routes/eventosRoutes');
const notasRoutes = require('./routes/notasRoutes');
const articulosRoutes = require('./routes/articulosRoutes');
const estadisticasRoutes = require('./routes/estadisticasRoutes');
const prediccionesRoutes = require('./routes/prediccionesRoutes');

const app = express();

app.use(cors);
app.use(express.json());

app.get('/', (req, res) => {
    res.json({
        mensaje: 'API Cobertura Futbolística (Matchpoint) funcionando',
        panel: '/panel'
    });
});

// Panel web de pruebas (front simple): http://localhost:3000/panel
app.use('/panel', express.static(path.join(__dirname, '..', 'public')));

app.use('/equipos', equiposRoutes);
app.use('/jugadores', jugadoresRoutes);
app.use('/partidos', partidosRoutes);
app.use('/eventos', eventosRoutes);
app.use('/notas', notasRoutes);
app.use('/articulos', articulosRoutes);
app.use('/estadisticas', estadisticasRoutes);
app.use('/predicciones', prediccionesRoutes);

// Siempre al final: rutas inexistentes y manejo central de errores
app.use(noEncontrado);
app.use(manejarErrores);

module.exports = app;
