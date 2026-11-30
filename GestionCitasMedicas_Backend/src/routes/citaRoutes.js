const {
    descargarConstanciaCita
} = require('../controllers/constanciaController');

const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    obtenerPorPaciente,
    obtenerPorDoctorUsuario,
    reservar,
    actualizar,
    eliminar,
    cancelar,
    cambiarEstado
} = require('../controllers/citaController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');

const router = express.Router();

// Todas las rutas requieren autenticación.
router.use(verificarToken);

// CONSULTAR TODAS LAS CITAS
router.get(
    '/',
    autorizarRoles('ADMIN', 'SUPERADMIN'),
    obtenerTodos
);

// CONSULTAR CITAS DE UN PACIENTE
router.get(
    '/paciente/:idPaciente',
    autorizarRoles('PACIENTE', 'ADMIN', 'SUPERADMIN'),
    obtenerPorPaciente
);

// CONSULTAR AGENDA DE UN MÉDICO
router.get(
    '/doctor/usuario/:idUsuario',
    autorizarRoles('MEDICO', 'MÉDICO', 'DOCTOR', 'ADMIN', 'SUPERADMIN'),
    obtenerPorDoctorUsuario
);

// RESERVAR CITA
router.post(
    '/',
    autorizarRoles('PACIENTE', 'ADMIN', 'SUPERADMIN'),
    reservar
);

// CAMBIAR ESTADO
router.put(
    '/:id/estado',
    autorizarRoles('MEDICO', 'MÉDICO', 'DOCTOR', 'ADMIN', 'SUPERADMIN'),
    cambiarEstado
);

// CANCELAR CITA
router.put(
    '/:id/cancelar',
    autorizarRoles('PACIENTE', 'ADMIN', 'SUPERADMIN'),
    cancelar
);

// DESCARGAR CONSTANCIA DE CITA (PDF)
// El controlador valida que el paciente o el médico
// solo accedan a sus propias citas.
router.get(
    '/:id/constancia',
    autorizarRoles('PACIENTE', 'MEDICO', 'MÉDICO', 'DOCTOR', 'ADMIN'),
    descargarConstanciaCita
);

// CONSULTAR CITA POR ID
router.get(
    '/:id',
    autorizarRoles('PACIENTE', 'MEDICO', 'MÉDICO', 'DOCTOR', 'ADMIN', 'SUPERADMIN'),
    obtenerPorId
);

// ACTUALIZAR CITA
router.put(
    '/:id',
    autorizarRoles('ADMIN', 'SUPERADMIN'),
    actualizar
);

// ELIMINAR CITA
router.delete(
    '/:id',
    autorizarRoles('ADMIN', 'SUPERADMIN'),
    eliminar
);

module.exports = router;
