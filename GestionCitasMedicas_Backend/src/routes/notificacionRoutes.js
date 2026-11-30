const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar,
    leer,
    noLeer,
    obtenerPorUsuario,
    obtenerNoLeidas
} = require('../controllers/notificacionController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');
const {
    soloPropioUsuario,
    propietarioNotificacion
} = require('../middlewares/propiedadMiddleware');

const router = express.Router();

router.use(verificarToken);

// ----------------------------------------------------------
// Consultas del propio usuario (ADMIN puede ver cualquiera).
// Deben ir antes de /:id
// ----------------------------------------------------------
router.get(
    '/usuario/:idUsuario/no-leidas',
    soloPropioUsuario('idUsuario'),
    obtenerNoLeidas
);

router.get(
    '/usuario/:idUsuario',
    soloPropioUsuario('idUsuario'),
    obtenerPorUsuario
);

// ----------------------------------------------------------
// Marcar leída / no leída: solo el dueño (o ADMIN).
// ----------------------------------------------------------
router.put('/:id/leida', propietarioNotificacion, leer);
router.put('/:id/no-leida', propietarioNotificacion, noLeer);

// ----------------------------------------------------------
// Gestión completa: solo ADMIN.
// ----------------------------------------------------------
router.get('/', autorizarRoles('ADMIN'), obtenerTodos);
router.get('/:id', propietarioNotificacion, obtenerPorId);
router.post('/', autorizarRoles('ADMIN'), registrar);
router.put('/:id', autorizarRoles('ADMIN'), actualizar);
router.delete('/:id', autorizarRoles('ADMIN'), eliminar);

module.exports = router;