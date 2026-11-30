const {
    listarAuditorias,
    obtenerAuditoriaPorId,
    listarAuditoriasPorCita,
    listarAuditoriasPorUsuario
} = require('../services/auditoriaService');

const listar = async (req, res) => {
    try {
        const auditorias = await listarAuditorias();

        res.json({
            estado: 'OK',
            cantidad: auditorias.length,
            auditorias
        });

    } catch (error) {
        console.error('Error al listar auditorías:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener las auditorías'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const auditoria = await obtenerAuditoriaPorId(id);

        if (!auditoria) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Registro de auditoría no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            auditoria
        });

    } catch (error) {
        console.error('Error al obtener auditoría:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener el registro de auditoría'
        });
    }
};

const listarPorCita = async (req, res) => {
    try {
        const { idCita } = req.params;

        const auditorias = await listarAuditoriasPorCita(idCita);

        res.json({
            estado: 'OK',
            cantidad: auditorias.length,
            auditorias
        });

    } catch (error) {
        console.error('Error al listar auditoría de cita:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener la auditoría de la cita'
        });
    }
};

const listarPorUsuario = async (req, res) => {
    try {
        const { idUsuario } = req.params;

        const auditorias = await listarAuditoriasPorUsuario(idUsuario);

        res.json({
            estado: 'OK',
            cantidad: auditorias.length,
            auditorias
        });

    } catch (error) {
        console.error('Error al listar auditoría por usuario:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener la auditoría del usuario'
        });
    }
};

module.exports = {
    listar,
    obtenerPorId,
    listarPorCita,
    listarPorUsuario
};