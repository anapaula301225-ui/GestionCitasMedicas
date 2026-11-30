const express = require('express');

const {
    listar,
    obtenerPorId,
    listarPorUsuario,
    listarPorAccion
} = require('../controllers/usuarioLogController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

// Los logs de usuario son solo para administrador.
router.use(verificarToken, autorizarRoles('ADMIN'));

router.get('/', listar);
router.get('/usuario/:idUsuario', listarPorUsuario);
router.get('/accion/:accion', listarPorAccion);
router.get('/:id', obtenerPorId);

module.exports = router;