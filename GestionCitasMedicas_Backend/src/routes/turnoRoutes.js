const express = require('express');
const router = express.Router();

const {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar,
    cambiarEstado,
    pasarAEspera,
    marcarProximo,
    llamar,
    iniciarTeletriaje,
    atender,
    noAsistio,
    cancelar,
    obtenerPorFecha,
    obtenerPorGrupo,
    obtenerPorPaciente,
    obtenerPorDoctorUsuario
} = require('../controllers/turnoController');

const {
    verificarToken
} = require('../middlewares/authMiddleware');

const {
    autorizarRoles
} = require('../middlewares/rolMiddleware');

// ============================================================
// TODAS LAS RUTAS REQUIEREN AUTENTICACIÓN
// ============================================================

router.use(verificarToken);

// ============================================================
// ROLES
// ============================================================

const ADMINS = ['ADMIN', 'SUPERADMIN'];

const PERSONAL_MEDICO = [
    'MEDICO',
    'MÉDICO',
    'DOCTOR',
    ...ADMINS
];

const SOLO_MEDICOS = [
    'MEDICO',
    'MÉDICO',
    'DOCTOR'
];

// ============================================================
// CONSULTAS PROPIAS
// ============================================================

router.get(
    '/paciente/:idPaciente',
    autorizarRoles('PACIENTE', ...ADMINS),
    obtenerPorPaciente
);

router.get(
    '/doctor/usuario/:idUsuario',
    autorizarRoles(...SOLO_MEDICOS, ...ADMINS),
    obtenerPorDoctorUsuario
);

// ============================================================
// CONSULTAS GENERALES
// ============================================================

router.get(
    '/fecha/:fecha',
    autorizarRoles(...PERSONAL_MEDICO),
    obtenerPorFecha
);

router.get(
    '/grupo/:grupo/fecha/:fecha',
    autorizarRoles(...PERSONAL_MEDICO),
    obtenerPorGrupo
);

router.get(
    '/',
    autorizarRoles(...ADMINS),
    obtenerTodos
);

router.get(
    '/:id',
    autorizarRoles(...PERSONAL_MEDICO),
    obtenerPorId
);

// ============================================================
// CRUD ADMINISTRATIVO
// ============================================================

router.post(
    '/',
    autorizarRoles(...ADMINS),
    registrar
);

router.put(
    '/:id',
    autorizarRoles(...ADMINS),
    actualizar
);

router.delete(
    '/:id',
    autorizarRoles(...ADMINS),
    eliminar
);

// ============================================================
// FLUJO DE ESTADOS
// ============================================================

router.put(
    '/:id/estado',
    autorizarRoles(...PERSONAL_MEDICO),
    cambiarEstado
);

router.put(
    '/:id/espera',
    autorizarRoles(...PERSONAL_MEDICO),
    pasarAEspera
);

router.put(
    '/:id/proximo',
    autorizarRoles(...PERSONAL_MEDICO),
    marcarProximo
);

router.put(
    '/:id/llamar',
    autorizarRoles(...PERSONAL_MEDICO),
    llamar
);

router.put(
    '/:id/teletriaje',
    autorizarRoles(...PERSONAL_MEDICO),
    iniciarTeletriaje
);

// ============================================================
// REGISTRO DE ATENCIÓN MÉDICA
// SOLO MÉDICOS
// ============================================================

router.put(
    '/:id/atender',
    autorizarRoles(...SOLO_MEDICOS),
    atender
);

// ============================================================
// OTROS ESTADOS
// ============================================================

router.put(
    '/:id/no-asistio',
    autorizarRoles(...PERSONAL_MEDICO),
    noAsistio
);

router.put(
    '/:id/cancelar',
    autorizarRoles(...PERSONAL_MEDICO),
    cancelar
);

module.exports = router;