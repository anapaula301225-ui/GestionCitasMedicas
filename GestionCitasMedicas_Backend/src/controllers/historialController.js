const pool = require('../config/database');

const {
    listarHistoriales,
    obtenerHistorialPorId,
    obtenerHistorialPorCita,
    listarHistorialesPorPaciente,
    listarHistorialesPorDoctor,
    crearHistorial,
    actualizarHistorial,
    eliminarHistorial
} = require('../services/historialService');


// ======================================================
// LISTAR TODOS
// ======================================================

const obtenerTodos = async (req, res) => {

    try {

        const historiales = await listarHistoriales();

        res.json({
            estado: 'OK',
            cantidad: historiales.length,
            historiales
        });

    } catch (error) {

        console.error('Error al listar historiales:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los historiales'
        });
    }
};


// ======================================================
// OBTENER POR ID
// ======================================================

const obtenerPorId = async (req, res) => {

    try {

        const { id } = req.params;

        const historial = await obtenerHistorialPorId(id);

        if (!historial) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Historial no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            historial
        });

    } catch (error) {

        console.error('Error al obtener historial:', error.message);

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el historial'
        });
    }
};


// ======================================================
// OBTENER HISTORIAL POR PACIENTE
// ======================================================

const obtenerPorPaciente = async (req, res) => {

    try {

        const { idPaciente } = req.params;

        const usuario = req.usuario;

        console.log('🔐 Usuario autenticado:', usuario);


        // Normalizamos el rol

        const rolUsuario = (
            usuario?.rol || ''
        ).toString().trim().toUpperCase();


        console.log('🔐 Rol normalizado:', rolUsuario);


        // Verificar rol

        if (
            rolUsuario !== 'PACIENTE' &&
            rolUsuario !== 'CLIENTE'
        ) {

            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo los pacientes pueden consultar este historial'
            });
        }


        // ==================================================
        // BUSCAR PACIENTE ASOCIADO AL USUARIO
        // ==================================================

        const [pacientes] = await pool.query(`
            SELECT id_paciente
            FROM Paciente
            WHERE id_usuario = ?
        `, [usuario.id_usuario]);


        console.log(
            '🏥 Pacientes asociados:',
            pacientes
        );


        if (pacientes.length === 0) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No se encontró un paciente asociado al usuario'
            });
        }


        const idPacienteUsuario =
            pacientes[0].id_paciente;


        console.log(
            '🏥 ID paciente del usuario:',
            idPacienteUsuario
        );

        console.log(
            '🏥 ID paciente solicitado:',
            idPaciente
        );


        // ==================================================
        // SEGURIDAD
        // ==================================================

        if (
            Number(idPaciente) !==
            Number(idPacienteUsuario)
        ) {

            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permiso para consultar este historial'
            });
        }


        // ==================================================
        // OBTENER HISTORIAL
        // ==================================================

        const historiales =
            await listarHistorialesPorPaciente(
                idPacienteUsuario
            );


        console.log(
            '📋 Historial encontrado:',
            historiales.length
        );


        res.json({
            estado: 'OK',
            cantidad: historiales.length,
            historiales
        });

    } catch (error) {

        console.error(
            '❌ Error al obtener historial del paciente:',
            error
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el historial del paciente'
        });
    }
};


// ======================================================
// OBTENER HISTORIAL POR MÉDICO
// ======================================================

const obtenerPorDoctor = async (req, res) => {

    try {

        const { idUsuario } = req.params;

        const usuario = req.usuario;


        const rolUsuario = (
            usuario?.rol || ''
        ).toString().trim().toUpperCase();


        console.log(
            '🔐 Rol del médico:',
            rolUsuario
        );


        if (
            rolUsuario !== 'MEDICO' &&
            rolUsuario !== 'MÉDICO' &&
            rolUsuario !== 'DOCTOR'
        ) {

            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo los médicos pueden consultar este historial'
            });
        }


        // El médico solo puede consultar su propio historial

        if (
            Number(idUsuario) !==
            Number(usuario.id_usuario)
        ) {

            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permiso para consultar este historial'
            });
        }


        const historiales =
            await listarHistorialesPorDoctor(idUsuario);


        res.json({
            estado: 'OK',
            cantidad: historiales.length,
            historiales
        });

    } catch (error) {

        console.error(
            '❌ Error al obtener historial del médico:',
            error
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el historial del médico'
        });
    }
};


// ======================================================
// REGISTRAR HISTORIAL
// ======================================================

const registrar = async (req, res) => {

    try {

        const {
            id_cita,
            diagnostico,
            tratamiento,
            observaciones_medicas
        } = req.body;


        if (!id_cita || !diagnostico) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_cita y diagnostico son obligatorios'
            });
        }


        if (diagnostico.trim().length < 2) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El diagnóstico debe tener al menos 2 caracteres'
            });
        }


        const resultado = await crearHistorial({
            id_cita,
            diagnostico,
            tratamiento,
            observaciones_medicas
        });


        res.status(201).json({
            estado: 'OK',
            mensaje: 'Historial registrado correctamente',
            id_historial: resultado.insertId
        });

    } catch (error) {

        console.error(
            'Error al registrar historial:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// ======================================================
// ACTUALIZAR HISTORIAL
// ======================================================

const actualizar = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            id_cita,
            diagnostico,
            tratamiento,
            observaciones_medicas
        } = req.body;


        if (!id_cita || !diagnostico) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_cita y diagnostico son obligatorios'
            });
        }


        if (diagnostico.trim().length < 2) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El diagnóstico debe tener al menos 2 caracteres'
            });
        }


        const resultado =
            await actualizarHistorial(
                id,
                {
                    id_cita,
                    diagnostico,
                    tratamiento,
                    observaciones_medicas
                }
            );


        if (resultado.affectedRows === 0) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Historial no encontrado'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Historial actualizado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al actualizar historial:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


// ======================================================
// ELIMINAR HISTORIAL
// ======================================================

const eliminar = async (req, res) => {

    try {

        const { id } = req.params;

        const resultado =
            await eliminarHistorial(id);


        if (resultado.affectedRows === 0) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Historial no encontrado'
            });
        }


        res.json({
            estado: 'OK',
            mensaje: 'Historial eliminado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al eliminar historial:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje:
                'No se puede eliminar el historial porque tiene registros relacionados'
        });
    }
};


// ======================================================
// OBTENER HISTORIAL POR CITA
// ======================================================

const obtenerPorCita = async (req, res) => {

    try {

        const { idCita } = req.params;

        const historial =
            await obtenerHistorialPorCita(idCita);


        if (!historial) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No existe historial para esta cita'
            });
        }


        res.json({
            estado: 'OK',
            historial
        });

    } catch (error) {

        console.error(
            'Error al obtener historial por cita:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el historial'
        });
    }
};


module.exports = {
    obtenerTodos,
    obtenerPorId,
    obtenerPorPaciente,
    obtenerPorDoctor,
    registrar,
    actualizar,
    eliminar,
    obtenerPorCita
};