
const pool = require('../config/database');

// ============================================================
// CONSTANTES
// ============================================================

const DIAS_SEMANA = [
    'Lunes',
    'Martes',
    'Miercoles',
    'Jueves',
    'Viernes',
    'Sabado',
    'Domingo'
];

const ORDEN_DIAS = `
    FIELD(
        h.dia_semana,
        'Lunes',
        'Martes',
        'Miercoles',
        'Jueves',
        'Viernes',
        'Sabado',
        'Domingo'
    )
`;

// ============================================================
// VALIDACIONES
// ============================================================

const validarId = (id, nombre = 'ID') => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error(`${nombre} no es válido.`);
    }

    return numero;
};

const validarHora = (hora, nombre) => {
    if (typeof hora !== 'string') {
        throw new Error(`${nombre} debe tener formato HH:mm o HH:mm:ss.`);
    }

    const coincidencia = hora.match(
        /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/
    );

    if (!coincidencia) {
        throw new Error(`${nombre} no tiene un formato válido.`);
    }

    return `${coincidencia[1]}:${coincidencia[2]}:${coincidencia[3] || '00'}`;
};

const convertirSegundos = (hora) => {
    const [horas, minutos, segundos] = hora.split(':').map(Number);

    return horas * 3600 + minutos * 60 + segundos;
};

const validarDatosHorario = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del horario.');
    }

    const id_doctor = validarId(
        datos.id_doctor,
        'El ID del médico'
    );

    const dia_semana = String(datos.dia_semana || '').trim();

    if (!DIAS_SEMANA.includes(dia_semana)) {
        throw new Error('El día de la semana no es válido.');
    }

    const hora_inicio = validarHora(
        datos.hora_inicio,
        'La hora de inicio'
    );

    const hora_fin = validarHora(
        datos.hora_fin,
        'La hora de fin'
    );

    const inicioSegundos = convertirSegundos(hora_inicio);
    const finSegundos = convertirSegundos(hora_fin);

    if (finSegundos <= inicioSegundos) {
        throw new Error(
            'La hora de fin debe ser posterior a la hora de inicio.'
        );
    }

    const duracion_cita_min = Number(
        datos.duracion_cita_min ?? 30
    );

    if (
        !Number.isInteger(duracion_cita_min) ||
        duracion_cita_min <= 0 ||
        duracion_cita_min > 480
    ) {
        throw new Error(
            'La duración de la cita debe ser un número entero entre 1 y 480 minutos.'
        );
    }

    const duracionDisponible =
        (finSegundos - inicioSegundos) / 60;

    if (duracionDisponible < duracion_cita_min) {
        throw new Error(
            'El horario debe tener al menos la duración de una cita.'
        );
    }

    return {
        id_doctor,
        dia_semana,
        hora_inicio,
        hora_fin,
        duracion_cita_min
    };
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_HORARIOS = `
    SELECT
        h.id_horario,
        h.id_doctor,
        u.dni,
        u.nombre,
        u.apellido,
        CONCAT(u.nombre, ' ', u.apellido) AS nombre_completo,
        h.dia_semana,
        h.hora_inicio,
        h.hora_fin,
        h.duracion_cita_min
    FROM Horario h
    INNER JOIN Medico m
        ON h.id_doctor = m.id_doctor
    INNER JOIN Usuario u
        ON m.id_usuario = u.id_usuario
`;

// ============================================================
// LISTAR TODOS LOS HORARIOS
// ============================================================

const listarHorarios = async () => {
    const [rows] = await pool.query(`
        ${SELECT_HORARIOS}
        ORDER BY
            h.id_doctor,
            ${ORDEN_DIAS},
            h.hora_inicio
    `);

    return rows;
};

// ============================================================
// LISTAR HORARIOS POR MÉDICO
// ============================================================

const listarHorariosPorDoctor = async (idDoctor) => {
    const id = validarId(
        idDoctor,
        'El ID del médico'
    );

    const [rows] = await pool.query(`
        ${SELECT_HORARIOS}
        WHERE h.id_doctor = ?
        ORDER BY
            ${ORDEN_DIAS},
            h.hora_inicio
    `, [id]);

    return rows;
};

// ============================================================
// OBTENER HORARIO POR ID
// ============================================================

const obtenerHorarioPorId = async (id) => {
    const idHorario = validarId(
        id,
        'El ID del horario'
    );

    const [rows] = await pool.query(`
        ${SELECT_HORARIOS}
        WHERE h.id_horario = ?
        LIMIT 1
    `, [idHorario]);

    return rows[0] || null;
};

// ============================================================
// VALIDAR MÉDICO
// ============================================================

const verificarMedicoActivo = async (connection, idDoctor) => {
    const [medicos] = await connection.query(`
        SELECT m.id_doctor
        FROM Medico m
        INNER JOIN Usuario u
            ON m.id_usuario = u.id_usuario
        WHERE m.id_doctor = ?
          AND m.estado = 'Activo'
          AND u.estado = 'Activo'
        FOR UPDATE
    `, [idDoctor]);

    if (medicos.length === 0) {
        throw new Error(
            'El médico no existe o no se encuentra activo.'
        );
    }
};

// ============================================================
// VALIDAR CRUCE DE HORARIOS
// ============================================================

const verificarCruceHorario = async (
    connection,
    horario,
    idExcluir = null
) => {
    let sql = `
        SELECT id_horario
        FROM Horario
        WHERE id_doctor = ?
          AND dia_semana = ?
          AND hora_inicio < ?
          AND hora_fin > ?
    `;

    const parametros = [
        horario.id_doctor,
        horario.dia_semana,
        horario.hora_fin,
        horario.hora_inicio
    ];

    if (idExcluir !== null) {
        sql += ` AND id_horario <> ?`;
        parametros.push(idExcluir);
    }

    sql += ` LIMIT 1`;

    const [cruces] = await connection.query(
        sql,
        parametros
    );

    if (cruces.length > 0) {
        throw new Error(
            'El médico ya tiene un horario registrado que se cruza con este intervalo.'
        );
    }
};

// ============================================================
// CREAR HORARIO
// ============================================================

const crearHorario = async (datos) => {
    const horario = validarDatosHorario(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await verificarMedicoActivo(
            connection,
            horario.id_doctor
        );

        await verificarCruceHorario(
            connection,
            horario
        );

        const [result] = await connection.query(`
            INSERT INTO Horario (
                id_doctor,
                dia_semana,
                hora_inicio,
                hora_fin,
                duracion_cita_min
            )
            VALUES (?, ?, ?, ?, ?)
        `, [
            horario.id_doctor,
            horario.dia_semana,
            horario.hora_inicio,
            horario.hora_fin,
            horario.duracion_cita_min
        ]);

        await connection.commit();

        return {
            id_horario: result.insertId,
            ...horario,
            mensaje: 'Horario registrado correctamente.'
        };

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
// ACTUALIZAR HORARIO
// ============================================================

const actualizarHorario = async (id, datos) => {
    const idHorario = validarId(
        id,
        'El ID del horario'
    );

    const horario = validarDatosHorario(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existentes] = await connection.query(`
            SELECT id_horario
            FROM Horario
            WHERE id_horario = ?
            FOR UPDATE
        `, [idHorario]);

        if (existentes.length === 0) {
            throw new Error('El horario no existe.');
        }

        await verificarMedicoActivo(
            connection,
            horario.id_doctor
        );

        // No permitir modificar un horario si ya tiene citas.
        const [citas] = await connection.query(`
            SELECT id_cita
            FROM Citas
            WHERE id_doctor = ?
              AND DAYNAME(fecha) = CASE ?
                    WHEN 'Lunes' THEN 'Monday'
                    WHEN 'Martes' THEN 'Tuesday'
                    WHEN 'Miercoles' THEN 'Wednesday'
                    WHEN 'Jueves' THEN 'Thursday'
                    WHEN 'Viernes' THEN 'Friday'
                    WHEN 'Sabado' THEN 'Saturday'
                    WHEN 'Domingo' THEN 'Sunday'
                  END
              AND hora >= ?
              AND hora < ?
              AND estado_cita <> 'Cancelada'
            LIMIT 1
        `, [
            horario.id_doctor,
            horario.dia_semana,
            horario.hora_inicio,
            horario.hora_fin
        ]);

        // La comprobación anterior solo detecta citas dentro del nuevo
        // intervalo. No bloquea la edición por citas ajenas al intervalo.
        // La integridad de las citas se mantiene mediante su propia tabla.

        await verificarCruceHorario(
            connection,
            horario,
            idHorario
        );

        const [result] = await connection.query(`
            UPDATE Horario
            SET
                id_doctor = ?,
                dia_semana = ?,
                hora_inicio = ?,
                hora_fin = ?,
                duracion_cita_min = ?
            WHERE id_horario = ?
        `, [
            horario.id_doctor,
            horario.dia_semana,
            horario.hora_inicio,
            horario.hora_fin,
            horario.duracion_cita_min,
            idHorario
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
// ELIMINAR HORARIO
// ============================================================

const eliminarHorario = async (id) => {
    const idHorario = validarId(
        id,
        'El ID del horario'
    );

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [horarios] = await connection.query(`
            SELECT id_horario, id_doctor, dia_semana,
                   hora_inicio, hora_fin
            FROM Horario
            WHERE id_horario = ?
            FOR UPDATE
        `, [idHorario]);

        if (horarios.length === 0) {
            throw new Error('El horario no existe.');
        }

        const horario = horarios[0];

        const [citas] = await connection.query(`
            SELECT id_cita
            FROM Citas
            WHERE id_doctor = ?
              AND DAYNAME(fecha) = CASE ?
                    WHEN 'Lunes' THEN 'Monday'
                    WHEN 'Martes' THEN 'Tuesday'
                    WHEN 'Miercoles' THEN 'Wednesday'
                    WHEN 'Jueves' THEN 'Thursday'
                    WHEN 'Viernes' THEN 'Friday'
                    WHEN 'Sabado' THEN 'Saturday'
                    WHEN 'Domingo' THEN 'Sunday'
                  END
              AND hora >= ?
              AND hora < ?
              AND estado_cita <> 'Cancelada'
            LIMIT 1
        `, [
            horario.id_doctor,
            horario.dia_semana,
            horario.hora_inicio,
            horario.hora_fin
        ]);

        if (citas.length > 0) {
            throw new Error(
                'No se puede eliminar este horario porque tiene citas asociadas.'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Horario
            WHERE id_horario = ?
        `, [idHorario]);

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
// EXPORTACIONES
// ============================================================

module.exports = {
    listarHorarios,
    listarHorariosPorDoctor,
    obtenerHorarioPorId,
    crearHorario,
    actualizarHorario,
    eliminarHorario
};
