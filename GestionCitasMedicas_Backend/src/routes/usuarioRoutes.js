
const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    cambiarEstado,
    eliminar
} = require('../controllers/usuarioController');

const {
    verificarToken
} = require('../middlewares/authMiddleware');

const {
    autorizarRoles
} = require('../middlewares/rolMiddleware');

const router = express.Router();

// ======================================================
// PROTECCIÓN DE RUTAS
// Todas requieren sesión y rol administrador.
// ======================================================

router.use(
    verificarToken,
    autorizarRoles('admin')
);

// ======================================================
// RUTAS DE USUARIOS
// ======================================================

// Listar usuarios
router.get('/', obtenerTodos);

// Obtener usuario por ID
router.get('/:id', obtenerPorId);

// Registrar usuario
router.post('/', registrar);

// Actualizar datos personales
router.put('/:id', actualizar);

// Cambiar estado: Activo, Inactivo o Bloqueado
router.patch('/:id/estado', cambiarEstado);

// Eliminar usuario
router.delete('/:id', eliminar);

module.exports = router;
