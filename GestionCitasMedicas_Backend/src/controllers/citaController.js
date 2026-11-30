
const {
    listarCitas,
    obtenerCitaPorId,
    reservarCita,
    actualizarCita,
    eliminarCita,
    cancelarCita,
    cambiarEstadoCita,
    listarCitasPorPaciente,
    listarCitasPorDoctorUsuario,
    obtenerIdPacientePorUsuario,
    obtenerIdMedicoPorUsuario
} = require('../services/citaService');

// ============================================================
// ESTADOS VÁLIDOS
// ============================================================

const estadosValidos = [
    'Pendiente',
    'Confirmada',
    'Pagada',
    'Atendida',
    'Cancelada',
    'No_Asistio'
];

// ============================================================
// UTILIDADES
// ============================================================

const normalizarRol = (rol) => {
    return String(rol || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
};

const obtenerIdUsuario = (req) => {
    const id = Number(req.usuario?.id_usuario);

    return Number.isInteger(id) && id > 0
        ? id
        : null;
};

const esAdministrador = (rol) => {
    return ['ADMIN', 'SUPERADMIN'].includes(rol);
};

const esPersonal = (rol) => {
    return ['ADMIN', 'SUPERADMIN', 'DOCTOR', 'MEDICO'].includes(rol);
};

const validarIdParametro = (valor) => {
    const id = Number(valor);

    return Number.isInteger(id) && id > 0
        ? id
        : null;
};

const responderError = (res, error, mensaje) => {
    console.error(mensaje, error);

    const mensajeError = error.message || mensaje;

    return res.status(400).json({
        estado: 'ERROR',
        mensaje: mensajeError
    });
};

// ============================================================
// OBTENER TODAS LAS CITAS
// ============================================================

const obtenerTodos = async (req, res) => {
    try {
        const rol = normalizarRol(req.usuario?.rol);

        if (!esAdministrador(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para consultar todas las citas'
            });
        }

        const citas = await listarCitas();

        return res.status(200).json({
            estado: 'OK',
            cantidad: citas.length,
            citas
        });
    } catch (error) {
        return responderError(res, error, 'Error al obtener las citas');
    }
};

// ============================================================
// OBTENER CITA POR ID
// ============================================================

const obtenerPorId = async (req, res) => {
    try {
        const id = validarIdParametro(req.params.id);
        const idUsuario = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);

        if (!id) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de cita inválido'
            });
        }

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Usuario autenticado no válido'
            });
        }

        const cita = await obtenerCitaPorId(id);

        if (!cita) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Cita no encontrada'
            });
        }

        if (rol === 'PACIENTE') {
            const idPaciente = await obtenerIdPacientePorUsuario(idUsuario);

            if (
                !idPaciente ||
                Number(cita.id_paciente) !== Number(idPaciente)
            ) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permiso para consultar esta cita'
                });
            }
        } else if (['DOCTOR', 'MEDICO'].includes(rol)) {
            const idDoctor = await obtenerIdMedicoPorUsuario(idUsuario);

            if (
                !idDoctor ||
                Number(cita.id_doctor) !== Number(idDoctor)
            ) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permiso para consultar esta cita'
                });
            }
        } else if (!esAdministrador(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para consultar esta cita'
            });
        }

        return res.status(200).json({
            estado: 'OK',
            cita
        });
    } catch (error) {
        return responderError(res, error, 'Error al obtener la cita');
    }
};

// ============================================================
// RESERVAR CITA
// ============================================================

const reservar = async (req, res) => {
    try {
        const idUsuario = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Usuario autenticado no válido'
            });
        }

        const {
            id_paciente,
            id_doctor,
            id_consultorio,
            fecha,
            hora,
            motivo_consulta,
            costo
        } = req.body;

        if (
            !id_doctor ||
            !id_consultorio ||
            !fecha ||
            !hora ||
            costo === undefined ||
            costo === null
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Faltan datos obligatorios para reservar la cita'
            });
        }

        if (
            !Number.isFinite(Number(costo)) ||
            Number(costo) <= 0
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El costo debe ser mayor que cero'
            });
        }

        let idPacienteFinal;

        if (rol === 'PACIENTE') {
            idPacienteFinal = await obtenerIdPacientePorUsuario(idUsuario);

            if (!idPacienteFinal) {
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: 'No se encontró un perfil de paciente asociado a tu usuario'
                });
            }
        } else if (esPersonal(rol)) {
            idPacienteFinal = validarIdParametro(id_paciente);

            if (!idPacienteFinal) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'Debes proporcionar un paciente válido'
                });
            }
        } else {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para reservar citas'
            });
        }

        const datos = {
            id_paciente: Number(idPacienteFinal),
            id_doctor: Number(id_doctor),
            id_consultorio: Number(id_consultorio),
            fecha,
            hora,
            motivo_consulta: motivo_consulta || null,
            costo: Number(costo)
        };

        const resultado = await reservarCita(datos);

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Cita reservada correctamente',
            resultado
        });
    } catch (error) {
        return responderError(res, error, 'Error al reservar la cita');
    }
};

// ============================================================
// ACTUALIZAR / REPROGRAMAR CITA
// ============================================================

const actualizar = async (req, res) => {
    try {
        const id = validarIdParametro(req.params.id);
        const rol = normalizarRol(req.usuario?.rol);

        if (!id) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de cita inválido'
            });
        }

        if (!esPersonal(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para reprogramar citas'
            });
        }

        const {
            id_paciente,
            id_doctor,
            id_consultorio,
            fecha,
            hora,
            motivo_consulta,
            costo
        } = req.body;

        if (
            !id_paciente ||
            !id_doctor ||
            !id_consultorio ||
            !fecha ||
            !hora ||
            costo === undefined ||
            costo === null
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Faltan datos obligatorios para reprogramar la cita'
            });
        }

        if (!Number.isFinite(Number(costo)) || Number(costo) <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El costo debe ser mayor que cero'
            });
        }

        const datos = {
            id_paciente: Number(id_paciente),
            id_doctor: Number(id_doctor),
            id_consultorio: Number(id_consultorio),
            fecha,
            hora,
            motivo_consulta: motivo_consulta || null,
            costo: Number(costo)
        };

        const resultado = await actualizarCita(id, datos);

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Cita reprogramada correctamente',
            resultado
        });
    } catch (error) {
        return responderError(res, error, 'Error al reprogramar la cita');
    }
};

// ============================================================
// ELIMINAR CITA
// ============================================================

const eliminar = async (req, res) => {
    try {
        const id = validarIdParametro(req.params.id);
        const rol = normalizarRol(req.usuario?.rol);

        if (!id) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de cita inválido'
            });
        }

        if (!esAdministrador(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo un administrador puede realizar esta operación'
            });
        }

        await eliminarCita(id);

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Cita eliminada correctamente'
        });
    } catch (error) {
        return responderError(res, error, 'No se pudo eliminar la cita');
    }
};

// ============================================================
// CANCELAR CITA
// ============================================================

const cancelar = async (req, res) => {
    try {
        const id = validarIdParametro(req.params.id);
        const idUsuario = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);

        if (!id) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de cita inválido'
            });
        }

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al usuario autenticado'
            });
        }

        if (rol === 'PACIENTE') {
            const idPaciente = await obtenerIdPacientePorUsuario(idUsuario);
            const cita = await obtenerCitaPorId(id);

            if (!cita) {
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: 'Cita no encontrada'
                });
            }

            if (
                !idPaciente ||
                Number(cita.id_paciente) !== Number(idPaciente)
            ) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permiso para cancelar esta cita'
                });
            }
        } else if (!esPersonal(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para cancelar citas'
            });
        }

        const resultado = await cancelarCita(id, idUsuario);

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Cita cancelada correctamente',
            resultado
        });
    } catch (error) {
        return responderError(res, error, 'Error al cancelar la cita');
    }
};

// ============================================================
// CAMBIAR ESTADO DE CITA
// ============================================================

const cambiarEstado = async (req, res) => {
    try {
        const id = validarIdParametro(req.params.id);
        const idUsuario = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);
        const { estado } = req.body;

        if (!id) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de cita inválido'
            });
        }

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al usuario autenticado'
            });
        }

        if (!estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El estado es obligatorio'
            });
        }

        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: `Estado inválido. Estados permitidos: ${estadosValidos.join(', ')}`
            });
        }

        if (estado === 'Confirmada') {
            if (!esPersonal(rol)) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permisos para confirmar citas'
                });
            }
        } else if (estado === 'Cancelada') {
            if (!esPersonal(rol) && rol !== 'PACIENTE') {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permisos para cancelar citas'
                });
            }

            if (rol === 'PACIENTE') {
                const idPaciente = await obtenerIdPacientePorUsuario(idUsuario);
                const cita = await obtenerCitaPorId(id);

                if (!cita) {
                    return res.status(404).json({
                        estado: 'ERROR',
                        mensaje: 'Cita no encontrada'
                    });
                }

                if (
                    !idPaciente ||
                    Number(cita.id_paciente) !== Number(idPaciente)
                ) {
                    return res.status(403).json({
                        estado: 'ERROR',
                        mensaje: 'No tienes permiso para cancelar esta cita'
                    });
                }
            }
        } else {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Este estado debe actualizarse desde el módulo correspondiente de pagos o turnos'
            });
        }

        const resultado = await cambiarEstadoCita(
            id,
            estado,
            idUsuario
        );

        return res.status(200).json({
            estado: 'OK',
            mensaje: `Cita cambiada a estado ${estado}`,
            resultado
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'Error al cambiar el estado de la cita'
        );
    }
};

// ============================================================
// CITAS DE UN PACIENTE
// ============================================================

const obtenerPorPaciente = async (req, res) => {
    try {
        const idPacienteSolicitado = validarIdParametro(req.params.idPaciente);
        const idUsuario = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);

        if (!idPacienteSolicitado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de paciente inválido'
            });
        }

        if (!idUsuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Usuario autenticado no válido'
            });
        }

        let idPacienteFinal = idPacienteSolicitado;

        if (rol === 'PACIENTE') {
            const idPacienteAutenticado =
                await obtenerIdPacientePorUsuario(idUsuario);

            if (
                !idPacienteAutenticado ||
                Number(idPacienteAutenticado) !== idPacienteSolicitado
            ) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permiso para consultar las citas de otro paciente'
                });
            }

            idPacienteFinal = idPacienteAutenticado;
        } else if (!esPersonal(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para consultar estas citas'
            });
        }

        const citas = await listarCitasPorPaciente(idPacienteFinal);

        return res.status(200).json({
            estado: 'OK',
            cantidad: citas.length,
            citas
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'Error al obtener las citas del paciente'
        );
    }
};

// ============================================================
// CITAS DE UN MÉDICO
// ============================================================

const obtenerPorDoctorUsuario = async (req, res) => {
    try {
        const idUsuarioSolicitado = validarIdParametro(req.params.idUsuario);
        const idUsuarioAutenticado = obtenerIdUsuario(req);
        const rol = normalizarRol(req.usuario?.rol);

        if (!idUsuarioSolicitado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Identificador de médico inválido'
            });
        }

        if (!idUsuarioAutenticado) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Usuario autenticado no válido'
            });
        }

        let idUsuarioFinal = idUsuarioSolicitado;

        if (['DOCTOR', 'MEDICO'].includes(rol)) {
            if (idUsuarioSolicitado !== idUsuarioAutenticado) {
                return res.status(403).json({
                    estado: 'ERROR',
                    mensaje: 'No tienes permiso para consultar las citas de otro médico'
                });
            }

            const idDoctor = await obtenerIdMedicoPorUsuario(idUsuarioAutenticado);

            if (!idDoctor) {
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: 'No se encontró un perfil médico asociado a tu usuario'
                });
            }

            idUsuarioFinal = idUsuarioAutenticado;
        } else if (!esAdministrador(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para consultar las citas del médico'
            });
        }

        const citas = await listarCitasPorDoctorUsuario(idUsuarioFinal);

        return res.status(200).json({
            estado: 'OK',
            cantidad: citas.length,
            citas
        });
    } catch (error) {
        return responderError(
            res,
            error,
            'Error al obtener las citas del médico'
        );
    }
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    obtenerTodos,
    obtenerPorId,
    reservar,
    actualizar,
    eliminar,
    cancelar,
    cambiarEstado,
    obtenerPorPaciente,
    obtenerPorDoctorUsuario
};
