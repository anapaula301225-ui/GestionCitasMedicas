
const express = require('express');

const {
    obtenerTodos,
    obtenerPorId,
    obtenerPorUsuario,
    registrar,
    actualizar,
    eliminar
} = require('../controllers/pacienteController');

const {
    verificarToken
} = require('../middlewares/authMiddleware');

const {
    autorizarRoles
} = require('../middlewares/rolMiddleware');

const router = express.Router();

// Todas las rutas requieren autenticación.
router.use(verificarToken);

// ADMIN: administración completa de pacientes.
router.get(
    '/',
    autorizarRoles('ADMIN', 'ADMINISTRADOR'),
    obtenerTodos
);

router.post(
    '/',
    autorizarRoles('ADMIN', 'ADMINISTRADOR'),
    registrar
);

router.put(
    '/:id',
    autorizarRoles('ADMIN', 'ADMINISTRADOR'),
    actualizar
);

router.delete(
    '/:id',
    autorizarRoles('ADMIN', 'ADMINISTRADOR'),
    eliminar
);

// ADMIN: puede consultar cualquier paciente.
// PACIENTE: únicamente puede consultar su propio registro.
router.get('/:id', async (req, res, next) => {
    try {
        const rol = String(req.usuario.rol)
            .trim()
            .toUpperCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        if (rol === 'ADMIN' || rol === 'ADMINISTRADOR') {
            return next();
        }

        if (rol !== 'PACIENTE') {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para consultar pacientes'
            });
        }

        const paciente = await require('../services/pacienteService')
            .obtenerPacientePorId(req.params.id);

        if (!paciente || Number(paciente.id_usuario) !== Number(req.usuario.id_usuario)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No puedes consultar información de otro paciente'
            });
        }

        return res.json({
            estado: 'OK',
            paciente
        });

    } catch (error) {
        next(error);
    }
}, obtenerPorId);

// Consultar paciente asociado al usuario autenticado.
// El PACIENTE solo puede consultar su propio registro.
router.get('/usuario/:idUsuario', async (req, res, next) => {
    try {
        const rol = String(req.usuario.rol)
            .trim()
            .toUpperCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        const idSolicitado = Number(req.params.idUsuario);
        const idAutenticado = Number(req.usuario.id_usuario);

        if (
            rol !== 'ADMIN' &&
            rol !== 'ADMINISTRADOR' &&
            (rol !== 'PACIENTE' || idSolicitado !== idAutenticado)
        ) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No puedes consultar el registro de otro usuario'
            });
        }

        return next();

    } catch (error) {
        next(error);
    }
}, obtenerPorUsuario);

module.exports = router;
