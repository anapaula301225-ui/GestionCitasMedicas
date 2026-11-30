const {
    listarLogs,
    obtenerLogPorId,
    listarLogsPorUsuario,
    listarLogsPorAccion
} = require('../services/usuarioLogService');

const listar = async (req, res) => {
    try {
        const logs = await listarLogs();

        res.json({
            estado: 'OK',
            cantidad: logs.length,
            logs
        });

    } catch (error) {
        console.error('Error al listar logs:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener los logs'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const log = await obtenerLogPorId(id);

        if (!log) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Registro de log no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            log
        });

    } catch (error) {
        console.error('Error al obtener log:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener el registro de log'
        });
    }
};

const listarPorUsuario = async (req, res) => {
    try {
        const { idUsuario } = req.params;

        const logs = await listarLogsPorUsuario(idUsuario);

        res.json({
            estado: 'OK',
            cantidad: logs.length,
            logs
        });

    } catch (error) {
        console.error('Error al listar logs por usuario:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener los logs del usuario'
        });
    }
};

const listarPorAccion = async (req, res) => {
    try {
        const { accion } = req.params;

        const logs = await listarLogsPorAccion(accion);

        res.json({
            estado: 'OK',
            cantidad: logs.length,
            logs
        });

    } catch (error) {
        console.error('Error al listar logs por acción:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener los logs por acción'
        });
    }
};

module.exports = {
    listar,
    obtenerPorId,
    listarPorUsuario,
    listarPorAccion
};