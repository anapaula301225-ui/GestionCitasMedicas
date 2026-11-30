const {
    listarConsultorios,
    obtenerConsultorioPorId,
    crearConsultorio,
    actualizarConsultorio,
    eliminarConsultorio
} = require('../services/consultorioService');

const obtenerTodos = async (req, res) => {
    try {
        const consultorios = await listarConsultorios();

        res.json({
            estado: 'OK',
            cantidad: consultorios.length,
            consultorios
        });

    } catch (error) {
        console.error('Error al listar consultorios:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los consultorios'
        });
    }
};

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const consultorio = await obtenerConsultorioPorId(id);

        if (!consultorio) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Consultorio no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            consultorio
        });

    } catch (error) {
        console.error('Error al obtener consultorio:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el consultorio'
        });
    }
};

const registrar = async (req, res) => {
    try {
        const {
            nombre_sala,
            piso,
            referencia,
            estado
        } = req.body;

        if (!nombre_sala || nombre_sala.trim() === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El nombre de la sala es obligatorio'
            });
        }

        if (piso === undefined || piso === null || piso === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El piso es obligatorio'
            });
        }

        if (!Number.isInteger(Number(piso)) || Number(piso) < 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El piso debe ser un número entero mayor o igual a 0'
            });
        }

        const resultado = await crearConsultorio({
            nombre_sala: nombre_sala.trim(),
            piso: Number(piso),
            referencia,
            estado
        });

        res.status(201).json({
            estado: 'OK',
            mensaje: 'Consultorio registrado correctamente',
            id_consultorio: resultado.insertId
        });

    } catch (error) {
        console.error('Error al registrar consultorio:', error.message);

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
            nombre_sala,
            piso,
            referencia,
            estado
        } = req.body;

        if (!nombre_sala || nombre_sala.trim() === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El nombre de la sala es obligatorio'
            });
        }

        if (piso === undefined || piso === null || piso === '') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El piso es obligatorio'
            });
        }

        if (!Number.isInteger(Number(piso)) || Number(piso) < 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El piso debe ser un número entero mayor o igual a 0'
            });
        }

        if (!estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El estado es obligatorio'
            });
        }

        const resultado = await actualizarConsultorio(id, {
            nombre_sala: nombre_sala.trim(),
            piso: Number(piso),
            referencia,
            estado
        });

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Consultorio no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Consultorio actualizado correctamente'
        });

    } catch (error) {
        console.error('Error al actualizar consultorio:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await eliminarConsultorio(id);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Consultorio no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Consultorio eliminado correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar consultorio:', error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: 'No se puede eliminar el consultorio porque tiene citas relacionadas'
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