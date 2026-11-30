const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    obtenerPorPaciente,
    obtenerPorDoctor,
    registrar,
    actualizar,
    eliminar,
    obtenerPorCita
} = require('../controllers/historialController');

const { verificarToken } = require('../middlewares/authMiddleware');
const { autorizarRoles } = require('../middlewares/rolMiddleware');
const {
    autorizarAccesoCita
} = require('../middlewares/propiedadMiddleware');

const router = express.Router();

router.use(verificarToken);

// ======================================================
// CONSULTAS ESPECÍFICAS
// IMPORTANTE: deben estar antes de /:id
// Estas dos validan el dueño dentro de su controlador.
// ======================================================
router.get('/paciente/:idPaciente', obtenerPorPaciente);
router.get('/doctor/usuario/:idUsuario', obtenerPorDoctor);

// Solo el paciente, el médico de la cita o ADMIN.
router.get(
    '/cita/:idCita',
    autorizarAccesoCita('cita'),
    obtenerPorCita
);

// ======================================================
// CRUD
// ======================================================

// Listado completo: solo ADMIN.
router.get('/', autorizarRoles('ADMIN'), obtenerTodos);

// Un historial: paciente o médico de esa cita (o ADMIN).
router.get(
    '/:id',
    autorizarAccesoCita('historial'),
    obtenerPorId
);

// Crear: solo el médico de la cita indicada.
router.post(
    '/',
    autorizarRoles('DOCTOR', 'MEDICO'),
    autorizarAccesoCita('body', {
        permitirPaciente: false,
        permitirAdmin: false
    }),
    registrar
);

// Editar: solo el médico dueño del historial y de la cita enviada.
router.put(
    '/:id',
    autorizarRoles('DOCTOR', 'MEDICO'),
    autorizarAccesoCita('historial', {
        permitirPaciente: false,
        permitirAdmin: false
    }),
    autorizarAccesoCita('body', {
        permitirPaciente: false,
        permitirAdmin: false
    }),
    actualizar
);

// Eliminar: solo ADMIN.
router.delete('/:id', autorizarRoles('ADMIN'), eliminar);

module.exports = router;