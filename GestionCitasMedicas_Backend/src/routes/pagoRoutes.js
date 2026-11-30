const express = require('express');
const router = express.Router();

const {
    obtenerTodos,
    obtenerMisPagos,
    obtenerPorId,
    registrar,
    confirmar,
    rechazar,
    reintentar
} = require('../controllers/pagoController');

const {
    verificarToken
} = require('../middlewares/authMiddleware');

// =====================================================
// MIDDLEWARE PARA VALIDAR ROLES
// =====================================================

const permitirRoles = (...rolesPermitidos) => {
    return (req, res, next) => {
        const rolUsuario = String(req.usuario?.rol || '').toUpperCase();

        if (!rolesPermitidos.includes(rolUsuario)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para realizar esta operación'
            });
        }

        next();
    };
};

// =====================================================
// TODAS LAS RUTAS REQUIEREN AUTENTICACIÓN
// =====================================================

router.use(verificarToken);

// =====================================================
// CONSULTAS
// =====================================================

// Listar todos los pagos: solamente ADMIN
router.get(
    '/',
    permitirRoles('ADMIN'),
    obtenerTodos
);

// Listar pagos del paciente autenticado
router.get(
    '/mis-pagos',
    permitirRoles('PACIENTE'),
    obtenerMisPagos
);

// Obtener un pago por ID: ADMIN o PACIENTE
router.get(
    '/:id',
    permitirRoles('ADMIN', 'PACIENTE'),
    obtenerPorId
);

// =====================================================
// REGISTRO DE PAGOS
// =====================================================

// Registrar pago: PACIENTE
router.post(
    '/',
    permitirRoles('PACIENTE'),
    registrar
);

// =====================================================
// CONFIRMAR Y RECHAZAR PAGOS
// =====================================================

// Confirmar pago: solamente ADMIN
router.put(
    '/:id/confirmar',
    permitirRoles('ADMIN'),
    confirmar
);

// Rechazar pago: solamente ADMIN
router.put(
    '/:id/rechazar',
    permitirRoles('ADMIN'),
    rechazar
);

// =====================================================
// REINTENTAR PAGO
// =====================================================

// Reintentar pago rechazado: PACIENTE
router.put(
    '/:id/reintentar',
    permitirRoles('PACIENTE'),
    reintentar
);

module.exports = router;