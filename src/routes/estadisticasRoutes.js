const express = require('express');
const c = require('../controllers/estadisticasController');

const router = express.Router();

router.get('/', c.obtener);

module.exports = router;
