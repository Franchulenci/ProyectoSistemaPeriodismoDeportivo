const express = require('express');
const c = require('../controllers/prediccionesController');

const router = express.Router();

router.get('/:idPartido', c.obtener);

module.exports = router;
