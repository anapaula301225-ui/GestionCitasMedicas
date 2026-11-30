const {
    listarEspecialidades,
    obtenerEspecialidadPorId,
    crearEspecialidad,
    actualizarEspecialidad,
    eliminarEspecialidad
} = require('../services/especialidadService');

const obtenerTodos = async (req, res) => {
    try {
        const especialidades = await listarEspecialidades();

        res.json({
            estado: 'OK',
            cantidad: especialidades.length,
            especialidades
        });

    } catch (error) {
        console.error('Error al listar especialidades:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener las especialidades'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const especialidad = await obtenerEspecialidadPorId(id);

        if (!especialidad) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Especialidad no encontrada'
            });
        }

        res.json({
            estado: 'OK',
            especialidad
        });

    } catch (error) {
        console.error('Error al obtener especialidad:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener la especialidad'
        });
    }
};

const registrar = async (req, res) => {
    try {
        const {
            nombre,
            descripcion,
            estado
        } = req.body;

        if (!nombre || nombre.trim() === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El nombre de la especialidad es obligatorio'
            });
        }

        const resultado = await crearEspecialidad({
            nombre: nombre.trim(),
            descripcion,
            estado
        });

        res.status(201).json({
            estado: 'OK',
            mensaje: 'Especialidad registrada correctamente',
            id_especialidad: resultado.insertId
        });

    } catch (error) {
        console.error('Error al registrar especialidad:', error.message);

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
            nombre,
            descripcion,
            estado
        } = req.body;

        if (!nombre || nombre.trim() === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El nombre de la especialidad es obligatorio'
            });
        }

        if (!estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El estado es obligatorio'
            });
        }

        const resultado = await actualizarEspecialidad(id, {
            nombre: nombre.trim(),
            descripcion,
            estado
        });

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Especialidad no encontrada'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Especialidad actualizada correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar especialidad:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await eliminarEspecialidad(id);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Especialidad no encontrada'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Especialidad eliminada correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar especialidad:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: 'No se puede eliminar la especialidad porque tiene médicos relacionados'
        });
    }
};

module.exports = {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
};