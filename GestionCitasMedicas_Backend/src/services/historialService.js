
const pool = require('../config/database');

// ======================================================
// CONSULTA BASE DE HISTORIALES
// ======================================================

const SELECT_HISTORIAL = `
    SELECT
        h.id_historial,
        h.id_cita,
        h.diagnostico,
        h.tratamiento,
        h.observaciones_medicas,
        h.fecha_atencion,

        c.fecha AS fecha_cita,
        c.hora AS hora_cita,
        c.motivo_consulta,
        c.estado_cita,

        c.id_paciente,
        CONCAT(up.nombre, ' ', up.apellido) AS paciente,

        c.id_doctor,
        CONCAT(ud.nombre, ' ', ud.apellido) AS medico,

        e.nombre AS especialidad

    FROM Historial_de_citas h

    INNER JOIN Citas c
        ON h.id_cita = c.id_cita

    INNER JOIN Paciente p
        ON c.id_paciente = p.id_paciente

    INNER JOIN Usuario up
        ON p.id_usuario = up.id_usuario

    INNER JOIN Medico m
        ON c.id_doctor = m.id_doctor

    INNER JOIN Usuario ud
        ON m.id_usuario = ud.id_usuario

    INNER JOIN Especialidad e
        ON m.id_especialidad = e.id_especialidad
`;

// ======================================================
// VALIDAR DATOS DEL HISTORIAL
// ======================================================

const validarDatosHistorial = (datos) => {
    const {
        diagnostico,
        tratamiento,
        observaciones_medicas
    } = datos || {};

    if (!diagnostico || !diagnostico.trim()) {
        throw new Error('El diagnóstico es obligatorio');
    }

    if (typeof diagnostico !== 'string') {
        throw new Error('El diagnóstico debe ser un texto válido');
    }

    if (
        tratamiento !== undefined &&
        tratamiento !== null &&
        typeof tratamiento !== 'string'
    ) {
        throw new Error('El tratamiento debe ser un texto válido');
    }

    if (
        observaciones_medicas !== undefined &&
        observaciones_medicas !== null &&
        typeof observaciones_medicas !== 'string'
    ) {
        throw new Error('Las observaciones médicas deben ser un texto válido');
    }

    return {
        diagnostico: diagnostico.trim(),
        tratamiento: tratamiento?.trim() || null,
        observaciones_medicas: observaciones_medicas?.trim() || null
    };
};

// ======================================================
// LISTAR TODOS LOS HISTORIALES
// ======================================================

const listarHistoriales = async () => {
    const [rows] = await pool.query(`
        ${SELECT_HISTORIAL}
        ORDER BY h.fecha_atencion DESC
    `);

    return rows;
};

// ======================================================
// OBTENER HISTORIAL POR ID
// ======================================================

const obtenerHistorialPorId = async (id) => {
    const [rows] = await pool.query(`
        ${SELECT_HISTORIAL}
        WHERE h.id_historial = ?
        LIMIT 1
    `, [id]);

    return rows[0] || null;
};

// ======================================================
// OBTENER HISTORIAL POR CITA
// ======================================================

const obtenerHistorialPorCita = async (idCita) => {
    const [rows] = await pool.query(`
        ${SELECT_HISTORIAL}
        WHERE h.id_cita = ?
        LIMIT 1
    `, [idCita]);

    return rows[0] || null;
};

// ======================================================
// LISTAR HISTORIALES POR PACIENTE
// ======================================================

const listarHistorialesPorPaciente = async (idPaciente) => {
    const [rows] = await pool.query(`
        ${SELECT_HISTORIAL}
        WHERE c.id_paciente = ?
        ORDER BY h.fecha_atencion DESC
    `, [idPaciente]);

    return rows;
};

// ======================================================
// LISTAR HISTORIALES POR MÉDICO
// Recibe el ID del usuario asociado al médico.
// ======================================================

const listarHistorialesPorDoctor = async (idUsuario) => {
    const [rows] = await pool.query(`
        ${SELECT_HISTORIAL}
        WHERE m.id_usuario = ?
        ORDER BY h.fecha_atencion DESC
    `, [idUsuario]);

    return rows;
};

// ======================================================
// CREAR HISTORIAL
// Solo permite registrar una atención de una cita atendible.
// ======================================================

const crearHistorial = async (datos) => {
    const { id_cita } = datos || {};
    const datosValidados = validarDatosHistorial(datos);

    if (!id_cita) {
        throw new Error('La cita es obligatoria');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [citas] = await connection.query(`
            SELECT id_cita, estado_cita
            FROM Citas
            WHERE id_cita = ?
            FOR UPDATE
        `, [id_cita]);

        if (citas.length === 0) {
            throw new Error('La cita no existe');
        }

        if (citas[0].estado_cita !== 'Atendida') {
            throw new Error(
                'Solo se puede registrar el historial de una cita atendida'
            );
        }

        const [existentes] = await connection.query(`
            SELECT id_historial
            FROM Historial_de_citas
            WHERE id_cita = ?
            LIMIT 1
        `, [id_cita]);

        if (existentes.length > 0) {
            throw new Error(
                'Esta cita ya tiene un historial médico registrado'
            );
        }

        const [result] = await connection.query(`
            INSERT INTO Historial_de_citas (
                id_cita,
                diagnostico,
                tratamiento,
                observaciones_medicas
            )
            VALUES (?, ?, ?, ?)
        `, [
            id_cita,
            datosValidados.diagnostico,
            datosValidados.tratamiento,
            datosValidados.observaciones_medicas
        ]);

        await connection.commit();

        return {
            insertId: result.insertId,
            affectedRows: result.affectedRows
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

// ======================================================
// ACTUALIZAR HISTORIAL
// No permite cambiar la cita asociada.
// ======================================================

const actualizarHistorial = async (id, datos) => {
    const datosValidados = validarDatosHistorial(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [historiales] = await connection.query(`
            SELECT id_historial, id_cita
            FROM Historial_de_citas
            WHERE id_historial = ?
            FOR UPDATE
        `, [id]);

        if (historiales.length === 0) {
            throw new Error('El historial médico no existe');
        }

        const [result] = await connection.query(`
            UPDATE Historial_de_citas
            SET
                diagnostico = ?,
                tratamiento = ?,
                observaciones_medicas = ?
            WHERE id_historial = ?
        `, [
            datosValidados.diagnostico,
            datosValidados.tratamiento,
            datosValidados.observaciones_medicas,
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

// ======================================================
// ELIMINAR HISTORIAL
// Protege la integridad de la información médica.
// ======================================================

const eliminarHistorial = async (id) => {
    throw new Error(
        'La eliminación de historiales médicos está restringida para proteger la integridad de la información clínica'
    );
};

// ======================================================
// EXPORTACIONES
// Se mantienen los nombres originales.
// ======================================================

module.exports = {
    listarHistoriales,
    obtenerHistorialPorId,
    obtenerHistorialPorCita,
    listarHistorialesPorPaciente,
    listarHistorialesPorDoctor,
    crearHistorial,
    actualizarHistorial,
    eliminarHistorial
};
