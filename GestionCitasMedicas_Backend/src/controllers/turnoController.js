
const {
    listarTurnos,
    obtenerTurnoPorId,
    crearTurno,
    actualizarTurno,
    eliminarTurno,
    cambiarEstadoTurno,
    registrarAtencionTurno,
    listarTurnosPorFecha,
    listarTurnosPorGrupo,
    listarTurnosPorPaciente,
    listarTurnosPorDoctorUsuario,
    obtenerUsuarioDePaciente
} = require('../services/turnoService');

// ============================================================
// CONFIGURACIÓN Y VALIDACIONES
// ============================================================

const estadosValidos = [
    'PENDIENTE',
    'EN_ESPERA',
    'PROXIMO',
    'LLAMANDO',
    'EN_TELETRIAJE',
    'ATENDIDO',
    'NO_ASISTIO',
    'CANCELADO'
];

const normalizarRol = (rol) => {
    return String(rol || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
};

const responderError = (res, error, mensaje = 'Ocurrió un error') => {
    console.error(`${mensaje}:`, error.message);

    return res.status(400).json({
        estado: 'ERROR',
        mensaje: error.message || mensaje
    });
};

const validarId = (valor) => {
    return Number.isInteger(Number(valor)) && Number(valor) > 0;
};

// Obtiene el identificador del usuario autenticado.
const obtenerIdUsuarioAutenticado = (req) => {
    const idUsuario = Number(req.usuario?.id_usuario);

    if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
        return null;
    }

    return idUsuario;
};

// ============================================================
// GET /api/turnos
// ============================================================

const obtenerTodos = async (req, res) => {
    try {
        const turnos = await listarTurnos();

        return res.json({
            estado: 'OK',
            cantidad: turnos.length,
            turnos
        });
    } catch (error) {
        console.error('Error al listar turnos:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los turnos'
        });
    }
};

// ============================================================
// GET /api/turnos/:id
// ============================================================

const obtenerPorId = async (req, res) => {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const turno = await obtenerTurnoPorId(Number(req.params.id));

        if (!turno) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Turno no encontrado'
            });
        }

        return res.json({
            estado: 'OK',
            turno
        });
    } catch (error) {
        console.error('Error al obtener turno:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el turno'
        });
    }
};

// ============================================================
// POST /api/turnos
// ============================================================

const registrar = async (req, res) => {
    try {
        const {
            id_cita,
            grupo,
            numero_turno,
            fecha_turno,
            posicion_cola
        } = req.body || {};

        if (
            id_cita == null ||
            grupo == null ||
            numero_turno == null ||
            !fecha_turno
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_cita, grupo, numero_turno y fecha_turno son obligatorios'
            });
        }

        if (!validarId(id_cita)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El id_cita debe ser un número mayor que 0'
            });
        }

        if (!validarId(grupo)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El grupo debe ser un número mayor que 0'
            });
        }

        if (!validarId(numero_turno)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El número de turno debe ser mayor que 0'
            });
        }

        if (
            posicion_cola != null &&
            !validarId(posicion_cola)
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'La posición en cola debe ser mayor que 0'
            });
        }

        const resultado = await crearTurno({
            id_cita: Number(id_cita),
            grupo: Number(grupo),
            numero_turno: Number(numero_turno),
            fecha_turno,
            posicion_cola: posicion_cola == null
                ? null
                : Number(posicion_cola)
        });

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Turno creado correctamente',
            id_turno: resultado.id_turno,
            turno: resultado
        });
    } catch (error) {
        return responderError(res, error, 'Error al crear turno');
    }
};

// ============================================================
// PUT /api/turnos/:id
// ============================================================

const actualizar = async (req, res) => {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const {
            id_cita,
            grupo,
            numero_turno,
            fecha_turno,
            posicion_cola
        } = req.body || {};

        if (
            id_cita == null ||
            grupo == null ||
            numero_turno == null ||
            !fecha_turno
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_cita, grupo, numero_turno y fecha_turno son obligatorios'
            });
        }

        if (
            !validarId(id_cita) ||
            !validarId(grupo) ||
            !validarId(numero_turno)
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Los identificadores, grupo y número de turno deben ser válidos'
            });
        }

        if (
            posicion_cola != null &&
            !validarId(posicion_cola)
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'La posición en cola debe ser mayor que 0'
            });
        }

        const resultado = await actualizarTurno(
            Number(req.params.id),
            {
                id_cita: Number(id_cita),
                grupo: Number(grupo),
                numero_turno: Number(numero_turno),
                fecha_turno,
                posicion_cola: posicion_cola == null
                    ? null
                    : Number(posicion_cola)
            }
        );

        if (!resultado || resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Turno no encontrado'
            });
        }

        return res.json({
            estado: 'OK',
            mensaje: 'Turno actualizado correctamente'
        });
    } catch (error) {
        return responderError(res, error, 'Error al actualizar turno');
    }
};

// ============================================================
// DELETE /api/turnos/:id
// ============================================================

const eliminar = async (req, res) => {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const resultado = await eliminarTurno(Number(req.params.id));

        if (!resultado || resultado.affectedRows === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Turno no encontrado'
            });
        }

        return res.json({
            estado: 'OK',
            mensaje: 'Turno eliminado correctamente'
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'No se pudo eliminar el turno'
        );
    }
};

// ============================================================
// PUT /api/turnos/:id/estado
// ============================================================

const cambiarEstado = async (req, res) => {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const idUsuario = obtenerIdUsuarioAutenticado(req);

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al usuario autenticado'
            });
        }

        const estado = String(req.body?.estado || '')
            .trim()
            .toUpperCase();

        if (!estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El estado es obligatorio'
            });
        }

        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Estado de turno no válido'
            });
        }

        // El estado ATENDIDO debe establecerse mediante
        // el procedimiento de registro de atención médica.
        if (estado === 'ATENDIDO') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Para marcar el turno como ATENDIDO debes registrar la atención médica'
            });
        }

        const resultado = await cambiarEstadoTurno(
            Number(req.params.id),
            estado,
            idUsuario
        );

        return res.json({
            estado: 'OK',
            mensaje: `Turno cambiado de ${resultado.estadoAnterior} a ${resultado.estadoNuevo}`,
            resultado
        });
    } catch (error) {
        return responderError(res, error, 'Error al cambiar estado');
    }
};

// ============================================================
// FUNCIÓN GENERAL PARA CAMBIOS DE ESTADO
// ============================================================

const ejecutarCambioEstado = async (
    req,
    res,
    nuevoEstado,
    mensaje
) => {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const idUsuario = obtenerIdUsuarioAutenticado(req);

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al usuario autenticado'
            });
        }

        const resultado = await cambiarEstadoTurno(
            Number(req.params.id),
            nuevoEstado,
            idUsuario
        );

        return res.json({
            estado: 'OK',
            mensaje: mensaje ||
                `Turno cambiado de ${resultado.estadoAnterior} a ${resultado.estadoNuevo}`,
            resultado
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'Error al cambiar estado del turno'
        );
    }
};

// ============================================================
// PUT /api/turnos/:id/espera
// ============================================================

const pasarAEspera = (req, res) => {
    return ejecutarCambioEstado(req, res, 'EN_ESPERA');
};

// ============================================================
// PUT /api/turnos/:id/proximo
// ============================================================

const marcarProximo = (req, res) => {
    return ejecutarCambioEstado(req, res, 'PROXIMO');
};

// ============================================================
// PUT /api/turnos/:id/llamar
// ============================================================

const llamar = (req, res) => {
    return ejecutarCambioEstado(req, res, 'LLAMANDO');
};

// ============================================================
// PUT /api/turnos/:id/teletriaje
// ============================================================

const iniciarTeletriaje = (req, res) => {
    return ejecutarCambioEstado(req, res, 'EN_TELETRIAJE');
};

// ============================================================
// PUT /api/turnos/:id/atender
// ============================================================

const atender = async (req, res) => {
    try {
        const rol = normalizarRol(req.usuario?.rol);

        if (!['MEDICO', 'DOCTOR'].includes(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo el médico asignado puede registrar la atención'
            });
        }

        if (!validarId(req.params.id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del turno no es válido'
            });
        }

        const idUsuario = obtenerIdUsuarioAutenticado(req);

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al médico autenticado'
            });
        }

        const {
            diagnostico,
            tratamiento,
            observaciones_medicas
        } = req.body || {};

        if (
            typeof diagnostico !== 'string' ||
            diagnostico.trim().length < 2
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El diagnóstico es obligatorio y debe contener al menos 2 caracteres'
            });
        }

        if (
            tratamiento != null &&
            typeof tratamiento !== 'string'
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El tratamiento debe ser un texto válido'
            });
        }

        if (
            observaciones_medicas != null &&
            typeof observaciones_medicas !== 'string'
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Las observaciones deben ser un texto válido'
            });
        }

        const datosAtencion = {
            diagnostico: diagnostico.trim(),
            tratamiento: tratamiento?.trim() || null,
            observaciones_medicas:
                observaciones_medicas?.trim() || null
        };

        const resultado = await registrarAtencionTurno(
            Number(req.params.id),
            datosAtencion,
            idUsuario
        );

        return res.json({
            estado: 'OK',
            mensaje: 'Atención registrada correctamente. El historial médico fue creado y la cita quedó atendida.',
            resultado
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'Error al registrar atención médica'
        );
    }
};

// ============================================================
// PUT /api/turnos/:id/no-asistio
// ============================================================

const noAsistio = (req, res) => {
    return ejecutarCambioEstado(
        req,
        res,
        'NO_ASISTIO',
        'Turno marcado como NO_ASISTIO y cita actualizada'
    );
};

// ============================================================
// PUT /api/turnos/:id/cancelar
// ============================================================

const cancelar = (req, res) => {
    return ejecutarCambioEstado(
        req,
        res,
        'CANCELADO',
        'Turno cancelado correctamente y cita actualizada'
    );
};

// ============================================================
// GET /api/turnos/fecha/:fecha
// ============================================================

const obtenerPorFecha = async (req, res) => {
    try {
        const { fecha } = req.params;

        const turnos = await listarTurnosPorFecha(fecha);

        return res.json({
            estado: 'OK',
            cantidad: turnos.length,
            fecha,
            turnos
        });
    } catch (error) {
        console.error('Error al obtener turnos por fecha:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los turnos'
        });
    }
};

// ============================================================
// GET /api/turnos/grupo/:grupo/fecha/:fecha
// ============================================================

const obtenerPorGrupo = async (req, res) => {
    try {
        const { grupo, fecha } = req.params;

        if (!validarId(grupo)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El grupo debe ser mayor que 0'
            });
        }

        const turnos = await listarTurnosPorGrupo(
            fecha,
            Number(grupo)
        );

        return res.json({
            estado: 'OK',
            cantidad: turnos.length,
            fecha,
            grupo: Number(grupo),
            turnos
        });
    } catch (error) {
        console.error('Error al obtener turnos por grupo:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los turnos del grupo'
        });
    }
};

// ============================================================
// GET /api/turnos/paciente/:idPaciente
// ============================================================

const obtenerPorPaciente = async (req, res) => {
    try {
        const idPaciente = Number(req.params.idPaciente);

        if (!Number.isInteger(idPaciente) || idPaciente <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del paciente no es válido'
            });
        }

        if (normalizarRol(req.usuario?.rol) === 'PACIENTE') {
            const idUsuarioPaciente =
                await obtenerUsuarioDePaciente(idPaciente);

            if (
                !idUsuarioPaciente ||
                Number(idUsuarioPaciente) !== Number(req.usuario.id_usuario)
            ) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'Solo puedes consultar tus propios turnos'
                });
            }
        }

        const turnos = await listarTurnosPorPaciente(idPaciente);

        return res.json({
            estado: 'OK',
            cantidad: turnos.length,
            turnos
        });
    } catch (error) {
        console.error('Error al obtener turnos del paciente:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los turnos del paciente'
        });
    }
};

// ============================================================
// GET /api/turnos/doctor/usuario/:idUsuario
// ============================================================

const obtenerPorDoctorUsuario = async (req, res) => {
    try {
        const idUsuario = Number(req.params.idUsuario);

        if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del usuario no es válido'
            });
        }

        const rol = normalizarRol(req.usuario?.rol);

        if (
            ['MEDICO', 'DOCTOR'].includes(rol) &&
            Number(req.usuario.id_usuario) !== idUsuario
        ) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo puedes consultar tus propios turnos'
            });
        }

        const turnos = await listarTurnosPorDoctorUsuario(idUsuario);

        return res.json({
            estado: 'OK',
            cantidad: turnos.length,
            turnos
        });
    } catch (error) {
        console.error('Error al obtener turnos del médico:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los turnos del médico'
        });
    }
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar,
    cambiarEstado,
    pasarAEspera,
    marcarProximo,
    llamar,
    iniciarTeletriaje,
    atender,
    noAsistio,
    cancelar,
    obtenerPorFecha,
    obtenerPorGrupo,
    obtenerPorPaciente,
    obtenerPorDoctorUsuario
};
