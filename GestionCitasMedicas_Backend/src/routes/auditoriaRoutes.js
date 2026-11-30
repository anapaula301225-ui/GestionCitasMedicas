const express = require('express');

const {
    listar,
    obtenerPorId,
    listarPorCita,
    listarPorUsuario
} = require('../controllers/auditoriaController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

// Toda la auditoría es solo para administrador.
router.use(verificarToken, autorizarRoles('ADMIN'));

router.get('/', listar);
router.get('/cita/:idCita', listarPorCita);
router.get('/usuario/:idUsuario', listarPorUsuario);
router.get('/:id', obtenerPorId);

module.exports = router;