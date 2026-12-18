const express = require('express');
const c = require('../controllers/eventosController');

const router = express.Router();

router.get('/', c.listar);
router.post('/', c.crear);

module.exports = router;
