const {
    listarPacientes,
    obtenerPacientePorId,
    obtenerPacientePorUsuario,
    crearPaciente,
    actualizarPaciente,
    eliminarPaciente
} = require('../services/pacienteService');

const obtenerTodos = async (req, res) => {
    try {
        const pacientes = await listarPacientes();

        res.json({
            estado: 'OK',
            cantidad: pacientes.length,
            pacientes
        });

    } catch (error) {
        console.error('Error al listar pacientes:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener los pacientes'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const paciente = await obtenerPacientePorId(id);

        if (!paciente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Paciente no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            paciente
        });

    } catch (error) {
        console.error('Error al obtener paciente:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener el paciente'
        });
    }
};

const obtenerPorUsuario = async (req, res) => {
    try {
        const { idUsuario } = req.params;

        const paciente = await obtenerPacientePorUsuario(idUsuario);

        if (!paciente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Paciente no encontrado para este usuario'
            });
        }

        res.json({
            estado: 'OK',
            paciente
        });

    } catch (error) {
        console.error('Error al obtener paciente por usuario:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener el paciente'
        });
    }
};

const registrar = async (req, res) => {
    try {
        const {
            id_usuario,
            tipo_sangre,
            alergias_cronicas,
            observaciones_generales,
            sexo,
            direccion
        } = req.body;

        if (!id_usuario) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El id_usuario es obligatorio'
            });
        }

        const resultado = await crearPaciente({
            id_usuario,
            tipo_sangre,
            alergias_cronicas,
            observaciones_generales,
            sexo,
            direccion
        });

        const paciente = await obtenerPacientePorId(
            resultado.insertId
        );

        res.status(201).json({
            estado: 'OK',
            mensaje: 'Paciente registrado correctamente',
            paciente
        });

    } catch (error) {
        console.error('Error al registrar paciente:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;

        const pacienteExistente = await obtenerPacientePorId(id);

        if (!pacienteExistente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Paciente no encontrado'
            });
        }

        const {
            id_usuario,
            tipo_sangre,
            alergias_cronicas,
            observaciones_generales,
            sexo,
            direccion
        } = req.body;

        if (!id_usuario) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El id_usuario es obligatorio'
            });
        }

        const resultado = await actualizarPaciente(id, {
            id_usuario,
            tipo_sangre,
            alergias_cronicas,
            observaciones_generales,
            sexo,
            direccion
        });

        if (resultado.affectedRows === 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'No se pudo actualizar el paciente'
            });
        }

        const pacienteActualizado = await obtenerPacientePorId(id);

        res.json({
            estado: 'OK',
            mensaje: 'Paciente actualizado correctamente',
            paciente: pacienteActualizado
        });

    } catch (error) {
        console.error('Error al actualizar paciente:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;

        const pacienteExistente = await obtenerPacientePorId(id);

        if (!pacienteExistente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Paciente no encontrado'
            });
        }

        const resultado = await eliminarPaciente(id);

        if (resultado.affectedRows === 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'No se pudo eliminar el paciente'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Paciente eliminado correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar paciente:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: 'No se puede eliminar el paciente porque tiene registros relacionados'
        });
    }
};

module.exports = {
    obtenerTodos,
    obtenerPorId,
    obtenerPorUsuario,
    registrar,
    actualizar,
    eliminar
};