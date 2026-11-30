const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
} = require('../controllers/especialidadController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

router.get('/', verificarToken, obtenerTodos);
router.get('/:id', verificarToken, obtenerPorId);

router.post('/', verificarToken, autorizarRoles('ADMIN'), registrar);
router.put('/:id', verificarToken, autorizarRoles('ADMIN'), actualizar);
router.delete('/:id', verificarToken, autorizarRoles('ADMIN'), eliminar);

module.exports = router;