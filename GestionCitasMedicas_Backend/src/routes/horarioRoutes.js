const express = require('express');

const {
    obtenerTodos,
    obtenerPorDoctor,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
} = require('../controllers/horarioController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

// Lectura: cualquier usuario autenticado.
router.get('/', verificarToken, obtenerTodos);

// IMPORTANTE: debe ir antes de /:id
router.get('/medico/:idDoctor', verificarToken, obtenerPorDoctor);

router.get('/:id', verificarToken, obtenerPorId);

// Escritura: solo administrador.
router.post('/', verificarToken, autorizarRoles('ADMIN'), registrar);
router.put('/:id', verificarToken, autorizarRoles('ADMIN'), actualizar);
router.delete('/:id', verificarToken, autorizarRoles('ADMIN'), eliminar);

module.exports = router;