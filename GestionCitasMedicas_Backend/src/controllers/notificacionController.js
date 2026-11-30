const {
    listarNotificaciones,
    obtenerNotificacionPorId,
    crearNotificacion,
    actualizarNotificacion,
    eliminarNotificacion,
    marcarLeida,
    marcarNoLeida,
    listarPorUsuario,
    listarNoLeidas
} = require('../services/notificacionService');


// GET /api/notificaciones
const obtenerTodos = async (req, res) => {
    try {

        const notificaciones = await listarNotificaciones();

        res.json({
            estado: 'OK',
            cantidad: notificaciones.length,
            notificaciones
        });

    } catch (error) {

        console.error(
            'Error al listar notificaciones:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener las notificaciones'
        });
    }
};


// GET /api/notificaciones/:id
const obtenerPorId = async (req, res) => {
    try {

        const { id } = req.params;

        const notificacion =
            await obtenerNotificacionPorId(id);

        if (!notificacion) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }

        res.json({
            estado: 'OK',
            notificacion
        });

    } catch (error) {

        console.error(
            'Error al obtener notificación:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener la notificación'
        });
    }
};


// POST /api/notificaciones
const registrar = async (req, res) => {
    try {

        const {
            id_usuario,
            id_cita,
            mensaje,
            leido
        } = req.body;


        if (!id_usuario || !mensaje) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_usuario y mensaje son obligatorios'
            });
        }


        if (mensaje.trim().length < 2) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El mensaje debe tener al menos 2 caracteres'
            });
        }


        if (
            leido !== undefined &&
            leido !== 0 &&
            leido !== 1
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El campo leido debe ser 0 o 1'
            });
        }


        const resultado = await crearNotificacion({
            id_usuario,
            id_cita,
            mensaje,
            leido
        });


        res.status(201).json({
            estado: 'OK',
            mensaje: 'Notificación creada correctamente',
            id_notificacion: resultado.insertId
        });

    } catch (error) {

        console.error(
            'Error al crear notificación:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// PUT /api/notificaciones/:id
const actualizar = async (req, res) => {
    try {

        const { id } = req.params;

        const {
            id_usuario,
            id_cita,
            mensaje,
            leido
        } = req.body;


        if (!id_usuario || !mensaje) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_usuario y mensaje son obligatorios'
            });
        }


        if (mensaje.trim().length < 2) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El mensaje debe tener al menos 2 caracteres'
            });
        }


        if (leido !== 0 && leido !== 1) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El campo leido debe ser 0 o 1'
            });
        }


        const resultado = await actualizarNotificacion(
            id,
            {
                id_usuario,
                id_cita,
                mensaje,
                leido
            }
        );


        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Notificación actualizada correctamente'
        });

    } catch (error) {

        console.error(
            'Error al actualizar notificación:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// DELETE /api/notificaciones/:id
const eliminar = async (req, res) => {
    try {

        const { id } = req.params;

        const resultado =
            await eliminarNotificacion(id);


        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Notificación eliminada correctamente'
        });

    } catch (error) {

        console.error(
            'Error al eliminar notificación:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// PUT /api/notificaciones/:id/leida
const leer = async (req, res) => {
    try {

        const { id } = req.params;

        const resultado = await marcarLeida(id);


        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Notificación marcada como leída'
        });

    } catch (error) {

        console.error(error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// PUT /api/notificaciones/:id/no-leida
const noLeer = async (req, res) => {
    try {

        const { id } = req.params;

        const resultado =
            await marcarNoLeida(id);


        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Notificación marcada como no leída'
        });

    } catch (error) {

        console.error(error.message);

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// GET /api/notificaciones/usuario/:idUsuario
const obtenerPorUsuario = async (req, res) => {
    try {

        const { idUsuario } = req.params;

        const notificaciones =
            await listarPorUsuario(idUsuario);


        res.json({
            estado: 'OK',
            cantidad: notificaciones.length,
            notificaciones
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener las notificaciones del usuario'
        });
    }
};


// GET /api/notificaciones/usuario/:idUsuario/no-leidas
const obtenerNoLeidas = async (req, res) => {
    try {

        const { idUsuario } = req.params;

        const notificaciones =
            await listarNoLeidas(idUsuario);


        res.json({
            estado: 'OK',
            cantidad: notificaciones.length,
            notificaciones
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener las notificaciones no leídas'
        });
    }
};


module.exports = {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar,
    leer,
    noLeer,
    obtenerPorUsuario,
    obtenerNoLeidas
};