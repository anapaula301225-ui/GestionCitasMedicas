
const pool = require('../config/database');

// ============================================================
// CONSULTA BASE DE TURNOS
// ============================================================

const CONSULTA_TURNOS = `
    SELECT
        t.id_turno,
        t.id_cita,
        t.grupo,
        t.numero_turno,
        t.fecha_turno,
        t.posicion_cola,
        t.estado,
        t.fecha_hora_asignacion,
        t.fecha_hora_llamado,
        t.fecha_hora_teletriaje,

        c.fecha AS fecha_cita,
        c.hora AS hora_cita,
        c.motivo_consulta,
        c.estado_cita,

        c.id_paciente,
        CONCAT(up.nombre, ' ', up.apellido) AS paciente,

        c.id_doctor,
        CONCAT(ud.nombre, ' ', ud.apellido) AS medico,

        e.nombre AS especialidad

    FROM Turnos t
    INNER JOIN Citas c ON t.id_cita = c.id_cita
    INNER JOIN Paciente p ON c.id_paciente = p.id_paciente
    INNER JOIN Usuario up ON p.id_usuario = up.id_usuario
    INNER JOIN Medico m ON c.id_doctor = m.id_doctor
    INNER JOIN Usuario ud ON m.id_usuario = ud.id_usuario
    INNER JOIN Especialidad e ON m.id_especialidad = e.id_especialidad
`;

// ============================================================
// ESTADOS Y TRANSICIONES
// ============================================================

const TRANSICIONES_PERMITIDAS = {
    PENDIENTE: ['EN_ESPERA', 'CANCELADO', 'NO_ASISTIO'],
    EN_ESPERA: ['PROXIMO', 'LLAMANDO', 'NO_ASISTIO', 'CANCELADO'],
    PROXIMO: ['LLAMANDO', 'NO_ASISTIO', 'CANCELADO'],
    LLAMANDO: ['EN_TELETRIAJE', 'NO_ASISTIO', 'CANCELADO'],
    EN_TELETRIAJE: ['NO_ASISTIO', 'CANCELADO'],
    ATENDIDO: [],
    NO_ASISTIO: [],
    CANCELADO: []
};

const ESTADOS_VALIDOS = Object.keys(TRANSICIONES_PERMITIDAS);

// ============================================================
// PROCESAR RESULTADOS DE PROCEDIMIENTOS ALMACENADOS
// ============================================================

const obtenerResultadoProcedimiento = (resultados) => {
    if (
        Array.isArray(resultados) &&
        Array.isArray(resultados[0])
    ) {
        return resultados[0][0] || null;
    }

    return null;
};

// ============================================================
// LISTAR TODOS LOS TURNOS
// ============================================================

const listarTurnos = async () => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        ORDER BY
            t.fecha_turno DESC,
            t.grupo ASC,
            t.numero_turno ASC
    `);

    return rows;
};

// ============================================================
// OBTENER TURNO POR ID
// ============================================================

const obtenerTurnoPorId = async (id) => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        WHERE t.id_turno = ?
    `, [id]);

    return rows[0] || null;
};

// ============================================================
// CREAR TURNO
// PROCEDIMIENTO: sp_CrearTurno
// ============================================================

const crearTurno = async (datos) => {
    const {
        id_cita,
        grupo,
        numero_turno,
        fecha_turno,
        posicion_cola
    } = datos;

    if (!id_cita || !grupo || !numero_turno || !fecha_turno) {
        throw new Error(
            'La cita, el grupo, el número de turno y la fecha son obligatorios'
        );
    }

    const [resultados] = await pool.query(
        'CALL sp_CrearTurno(?, ?, ?, ?, ?)',
        [
            id_cita,
            grupo,
            numero_turno,
            fecha_turno,
            posicion_cola ?? null
        ]
    );

    const turno = obtenerResultadoProcedimiento(resultados);

    if (!turno) {
        throw new Error('No se pudo obtener el turno creado');
    }

    return turno;
};

// ============================================================
// ACTUALIZAR DATOS DEL TURNO
// ============================================================

const actualizarTurno = async (id, datos) => {
    const {
        id_cita,
        grupo,
        numero_turno,
        fecha_turno,
        posicion_cola
    } = datos;

    if (!id_cita || !grupo || !numero_turno || !fecha_turno) {
        throw new Error(
            'La cita, el grupo, el número de turno y la fecha son obligatorios'
        );
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [turnos] = await connection.query(`
            SELECT id_turno, id_cita, estado
            FROM Turnos
            WHERE id_turno = ?
            FOR UPDATE
        `, [id]);

        if (turnos.length === 0) {
            throw new Error('Turno no encontrado');
        }

        const turnoActual = turnos[0];

        if (
            ['ATENDIDO', 'NO_ASISTIO', 'CANCELADO']
                .includes(turnoActual.estado)
        ) {
            throw new Error(
                'No se pueden modificar los datos de un turno finalizado'
            );
        }

        if (Number(turnoActual.id_cita) !== Number(id_cita)) {
            const [citas] = await connection.query(`
                SELECT id_cita, estado_cita
                FROM Citas
                WHERE id_cita = ?
                FOR UPDATE
            `, [id_cita]);

            if (citas.length === 0) {
                throw new Error('La nueva cita no existe');
            }

            if (
                ['Atendida', 'Cancelada', 'No_Asistio']
                    .includes(citas[0].estado_cita)
            ) {
                throw new Error(
                    `No se puede asignar un turno a una cita en estado ${citas[0].estado_cita}`
                );
            }

            const [duplicados] = await connection.query(`
                SELECT id_turno
                FROM Turnos
                WHERE id_cita = ?
                  AND id_turno <> ?
                LIMIT 1
            `, [id_cita, id]);

            if (duplicados.length > 0) {
                throw new Error(
                    'La nueva cita ya tiene un turno asignado'
                );
            }
        }

        const [result] = await connection.query(`
            UPDATE Turnos
            SET
                id_cita = ?,
                grupo = ?,
                numero_turno = ?,
                fecha_turno = ?,
                posicion_cola = ?
            WHERE id_turno = ?
        `, [
            id_cita,
            grupo,
            numero_turno,
            fecha_turno,
            posicion_cola ?? null,
            id
        ]);

        await connection.commit();

        return result;

    } catch (error) {
        try {
            await connection.rollback();
        } catch (_) {}

        throw error;

    } finally {
        connection.release();
    }
};

// ============================================================
// ELIMINAR TURNO
// ============================================================

const eliminarTurno = async (id) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [turnos] = await connection.query(`
            SELECT id_turno, id_cita, estado
            FROM Turnos
            WHERE id_turno = ?
            FOR UPDATE
        `, [id]);

        if (turnos.length === 0) {
            throw new Error('Turno no encontrado');
        }

        if (turnos[0].estado === 'ATENDIDO') {
            throw new Error(
                'No se puede eliminar un turno que ya tiene una atención médica registrada'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Turnos
            WHERE id_turno = ?
        `, [id]);

        await connection.commit();

        return result;

    } catch (error) {
        try {
            await connection.rollback();
        } catch (_) {}

        throw error;

    } finally {
        connection.release();
    }
};

// ============================================================
// OBTENER ESTADO DEL TURNO
// ============================================================

const obtenerEstadoTurno = async (id) => {
    const [rows] = await pool.query(`
        SELECT
            id_turno,
            id_cita,
            estado
        FROM Turnos
        WHERE id_turno = ?
    `, [id]);

    return rows[0] || null;
};

// ============================================================
// CAMBIAR ESTADO DEL TURNO
// PROCEDIMIENTO: sp_CambiarEstadoTurno
// ============================================================

const cambiarEstadoTurno = async (id, estado, idUsuario) => {
    if (!estado || !ESTADOS_VALIDOS.includes(estado)) {
        throw new Error('El estado del turno no es válido');
    }

    if (estado === 'ATENDIDO') {
        throw new Error(
            'Para finalizar el turno debes registrar primero la atención médica'
        );
    }

    if (!idUsuario) {
        throw new Error(
            'No se pudo identificar al usuario responsable del cambio'
        );
    }

    const [resultados] = await pool.query(
        'CALL sp_CambiarEstadoTurno(?, ?, ?)',
        [
            id,
            estado,
            idUsuario
        ]
    );

    const resultado = obtenerResultadoProcedimiento(resultados);

    if (!resultado) {
        throw new Error('No se pudo obtener el resultado del cambio de estado');
    }

    return {
        affectedRows: 1,
        estadoAnterior: resultado.estado_anterior,
        estadoNuevo: resultado.estado_nuevo,
        id_turno: resultado.id_turno,
        id_cita: resultado.id_cita
    };
};

// ============================================================
// REGISTRAR ATENCIÓN MÉDICA
// PROCEDIMIENTO: sp_RegistrarAtencionTurno
// ============================================================

const registrarAtencionTurno = async (
    idTurno,
    datosAtencion,
    idUsuario
) => {
    const {
        diagnostico,
        tratamiento,
        observaciones_medicas
    } = datosAtencion || {};

    if (
        typeof diagnostico !== 'string' ||
        !diagnostico.trim()
    ) {
        throw new Error('El diagnóstico es obligatorio');
    }

    if (!idUsuario) {
        throw new Error(
            'No se pudo identificar al médico autenticado'
        );
    }

    const [resultados] = await pool.query(
        'CALL sp_RegistrarAtencionTurno(?, ?, ?, ?, ?)',
        [
            idTurno,
            diagnostico.trim(),
            tratamiento?.trim() || null,
            observaciones_medicas?.trim() || null,
            idUsuario
        ]
    );

    const resultado = obtenerResultadoProcedimiento(resultados);

    if (!resultado) {
        throw new Error('No se pudo obtener el resultado del registro de atención');
    }

    return {
        id_turno: resultado.id_turno,
        id_cita: resultado.id_cita,
        estado_turno: resultado.estado_turno,
        estado_cita: resultado.estado_cita,
        mensaje: resultado.mensaje
    };
};

// ============================================================
// LISTAR TURNOS POR FECHA
// ============================================================

const listarTurnosPorFecha = async (fecha) => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        WHERE t.fecha_turno = ?
        ORDER BY t.grupo ASC, t.numero_turno ASC
    `, [fecha]);

    return rows;
};

// ============================================================
// LISTAR TURNOS POR GRUPO Y FECHA
// ============================================================

const listarTurnosPorGrupo = async (fecha, grupo) => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        WHERE t.fecha_turno = ?
          AND t.grupo = ?
        ORDER BY t.numero_turno ASC
    `, [fecha, grupo]);

    return rows;
};

// ============================================================
// LISTAR TURNOS POR PACIENTE
// ============================================================

const listarTurnosPorPaciente = async (idPaciente) => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        WHERE c.id_paciente = ?
        ORDER BY
            t.fecha_turno DESC,
            t.numero_turno ASC
    `, [idPaciente]);

    return rows;
};

// ============================================================
// LISTAR TURNOS POR MÉDICO
// Recibe ID del usuario, no ID del médico.
// ============================================================

const listarTurnosPorDoctorUsuario = async (idUsuario) => {
    const [rows] = await pool.query(`
        ${CONSULTA_TURNOS}
        WHERE m.id_usuario = ?
        ORDER BY
            t.fecha_turno DESC,
            t.grupo ASC,
            t.numero_turno ASC
    `, [idUsuario]);

    return rows;
};

// ============================================================
// OBTENER USUARIO ASOCIADO A UN PACIENTE
// ============================================================

const obtenerUsuarioDePaciente = async (idPaciente) => {
    const [rows] = await pool.query(`
        SELECT id_usuario
        FROM Paciente
        WHERE id_paciente = ?
        LIMIT 1
    `, [idPaciente]);

    return rows.length > 0
        ? rows[0].id_usuario
        : null;
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    listarTurnos,
    obtenerTurnoPorId,
    crearTurno,
    actualizarTurno,
    eliminarTurno,
    obtenerEstadoTurno,
    cambiarEstadoTurno,
    registrarAtencionTurno,
    listarTurnosPorFecha,
    listarTurnosPorGrupo,
    listarTurnosPorPaciente,
    listarTurnosPorDoctorUsuario,
    obtenerUsuarioDePaciente
};
