const express = require('express');

const {
    obtenerTodos,
    obtenerPorEspecialidad,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
} = require('../controllers/medicoController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

// Lectura: cualquier usuario autenticado (el paciente la usa al reservar).
router.get('/', verificarToken, obtenerTodos);
router.get('/especialidad/:idEspecialidad', verificarToken, obtenerPorEspecialidad);
router.get('/:id', verificarToken, obtenerPorId);

// Escritura: solo administrador.
router.post('/', verificarToken, autorizarRoles('ADMIN'), registrar);
router.put('/:id', verificarToken, autorizarRoles('ADMIN'), actualizar);
router.delete('/:id', verificarToken, autorizarRoles('ADMIN'), eliminar);

module.exports = router;