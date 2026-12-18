const express = require('express');
const c = require('../controllers/articulosController');

const router = express.Router();

router.get('/', c.listar);
router.post('/generar', c.generar);
router.get('/:id', c.obtener);
router.delete('/:id', c.eliminar);

module.exports = router;
