const {
    listarMedicos,
    listarMedicosPorEspecialidad,
    obtenerMedicoPorId,
    crearMedico,
    actualizarMedico,
    eliminarMedico
} = require('../services/medicoService');

const obtenerTodos = async (req, res) => {
    try {
        const medicos = await listarMedicos();

        res.json({
            estado: 'OK',
            cantidad: medicos.length,
            medicos
        });

    } catch (error) {
        console.error('Error al listar médicos:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los médicos'
        });
    }
};

const obtenerPorEspecialidad = async (req, res) => {
    try {
        const { idEspecialidad } = req.params;

        if (!idEspecialidad || isNaN(Number(idEspecialidad))) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El ID de especialidad no es válido'
            });
        }

        const medicos = await listarMedicosPorEspecialidad(
            Number(idEspecialidad)
        );

        res.json({
            estado: 'OK',
            cantidad: medicos.length,
            medicos
        });

    } catch (error) {
        console.error(
            'Error al listar médicos por especialidad:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los médicos de la especialidad'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const medico = await obtenerMedicoPorId(id);

        if (!medico) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Médico no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            medico
        });

    } catch (error) {
        console.error('Error al obtener médico:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el médico'
        });
    }
};

const registrar = async (req, res) => {
    try {
        const {
            id_usuario,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional,
            estado
        } = req.body;

        if (!id_usuario || !id_especialidad) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_usuario e id_especialidad son obligatorios'
            });
        }

        const resultado = await crearMedico({
            id_usuario,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional,
            estado
        });

        res.status(201).json({
            estado: 'OK',
            mensaje: 'Médico registrado correctamente',
            id_doctor: resultado.insertId
        });

    } catch (error) {
        console.error('Error al registrar médico:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            id_usuario,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional,
            estado
        } = req.body;

        if (!id_usuario || !id_especialidad || !estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje:
                    'id_usuario, id_especialidad y estado son obligatorios'
            });
        }

        const resultado = await actualizarMedico(id, {
            id_usuario,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional,
            estado
        });

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Médico no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Médico actualizado correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar médico:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await eliminarMedico(id);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Médico no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Médico eliminado correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar médico:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje:
                'No se puede eliminar el médico porque puede tener registros relacionados'
        });
    }
};

module.exports = {
    obtenerTodos,
    obtenerPorEspecialidad,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
};