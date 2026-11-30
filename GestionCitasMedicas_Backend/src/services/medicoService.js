
const pool = require('../config/database');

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

const validarDatosMedico = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del médico.');
    }

    const id_usuario = validarId(
        datos.id_usuario,
        'El ID del usuario'
    );

    const id_especialidad = validarId(
        datos.id_especialidad,
        'El ID de la especialidad'
    );

    const experiencia = Number(datos.experiencia_anios ?? 0);

    if (
        !Number.isInteger(experiencia) ||
        experiencia < 0
    ) {
        throw new Error('Los años de experiencia no son válidos.');
    }

    const estadosPermitidos = [
        'Activo',
        'Vacaciones',
        'Suspendido'
    ];

    const estado = datos.estado || 'Activo';

    if (!estadosPermitidos.includes(estado)) {
        throw new Error('El estado del médico no es válido.');
    }

    return {
        id_usuario,
        id_especialidad,
        colegiatura: datos.colegiatura
            ? String(datos.colegiatura).trim()
            : null,
        experiencia_anios: experiencia,
        descripcion_profesional: datos.descripcion_profesional
            ? String(datos.descripcion_profesional).trim()
            : null,
        estado
    };
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_MEDICOS = `
    SELECT
        m.id_doctor,
        m.id_usuario,
        u.dni,
        u.nombre,
        u.apellido,
        u.correo,
        u.telefono,
        m.id_especialidad,
        e.nombre AS especialidad,
        m.colegiatura,
        m.experiencia_anios,
        m.descripcion_profesional,
        m.estado
    FROM Medico m
    INNER JOIN Usuario u
        ON m.id_usuario = u.id_usuario
    INNER JOIN Especialidad e
        ON m.id_especialidad = e.id_especialidad
`;

// ============================================================
// LISTAR TODOS LOS MÉDICOS
// ============================================================

const listarMedicos = async () => {
    const [rows] = await pool.query(`
        ${SELECT_MEDICOS}
        ORDER BY m.id_doctor DESC
    `);

    return rows;
};

// ============================================================
// LISTAR MÉDICOS POR ESPECIALIDAD
// ============================================================

const listarMedicosPorEspecialidad = async (idEspecialidad) => {
    const id = validarId(
        idEspecialidad,
        'El ID de la especialidad'
    );

    const [rows] = await pool.query(`
        ${SELECT_MEDICOS}
        WHERE m.id_especialidad = ?
          AND m.estado = 'Activo'
          AND u.estado = 'Activo'
          AND e.estado = 'Activo'
        ORDER BY u.apellido ASC, u.nombre ASC
    `, [id]);

    return rows;
};

// ============================================================
// OBTENER MÉDICO POR ID
// ============================================================

const obtenerMedicoPorId = async (id) => {
    const idMedico = validarId(
        id,
        'El ID del médico'
    );

    const [rows] = await pool.query(`
        ${SELECT_MEDICOS}
        WHERE m.id_doctor = ?
        LIMIT 1
    `, [idMedico]);

    return rows[0] || null;
};

// ============================================================
// CREAR MÉDICO
// ============================================================

const crearMedico = async (datos) => {
    const medico = validarDatosMedico(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Verificar usuario.
        const [usuarios] = await connection.query(`
            SELECT id_usuario, rol
            FROM Usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [medico.id_usuario]);

        if (usuarios.length === 0) {
            throw new Error('El usuario indicado no existe.');
        }

        if (usuarios[0].rol !== 'doctor') {
            throw new Error(
                'El usuario debe tener el rol doctor para crear su perfil médico.'
            );
        }

        // Verificar que no tenga ya un perfil médico.
        const [medicos] = await connection.query(`
            SELECT id_doctor
            FROM Medico
            WHERE id_usuario = ?
            LIMIT 1
        `, [medico.id_usuario]);

        if (medicos.length > 0) {
            throw new Error(
                'Este usuario ya tiene un perfil médico registrado.'
            );
        }

        // Verificar especialidad.
        const [especialidades] = await connection.query(`
            SELECT id_especialidad
            FROM Especialidad
            WHERE id_especialidad = ?
              AND estado = 'Activo'
            LIMIT 1
        `, [medico.id_especialidad]);

        if (especialidades.length === 0) {
            throw new Error(
                'La especialidad no existe o se encuentra inactiva.'
            );
        }

        const [result] = await connection.query(`
            INSERT INTO Medico (
                id_usuario,
                id_especialidad,
                colegiatura,
                experiencia_anios,
                descripcion_profesional,
                estado
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            medico.id_usuario,
            medico.id_especialidad,
            medico.colegiatura,
            medico.experiencia_anios,
            medico.descripcion_profesional,
            medico.estado
        ]);

        await connection.commit();

        return {
            id_doctor: result.insertId,
            ...medico,
            mensaje: 'Médico registrado correctamente.'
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
// ACTUALIZAR MÉDICO
// ============================================================

const actualizarMedico = async (id, datos) => {
    const idMedico = validarId(
        id,
        'El ID del médico'
    );

    const medico = validarDatosMedico(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existentes] = await connection.query(`
            SELECT id_doctor, id_usuario
            FROM Medico
            WHERE id_doctor = ?
            FOR UPDATE
        `, [idMedico]);

        if (existentes.length === 0) {
            throw new Error('El médico no existe.');
        }

        const [usuarios] = await connection.query(`
            SELECT id_usuario, rol
            FROM Usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [medico.id_usuario]);

        if (usuarios.length === 0) {
            throw new Error('El usuario indicado no existe.');
        }

        if (usuarios[0].rol !== 'doctor') {
            throw new Error(
                'El usuario asociado debe tener el rol doctor.'
            );
        }

        // Evitar que otro médico tenga el mismo usuario.
        const [duplicados] = await connection.query(`
            SELECT id_doctor
            FROM Medico
            WHERE id_usuario = ?
              AND id_doctor <> ?
            LIMIT 1
        `, [medico.id_usuario, idMedico]);

        if (duplicados.length > 0) {
            throw new Error(
                'Este usuario ya está asociado a otro médico.'
            );
        }

        const [especialidades] = await connection.query(`
            SELECT id_especialidad
            FROM Especialidad
            WHERE id_especialidad = ?
              AND estado = 'Activo'
            LIMIT 1
        `, [medico.id_especialidad]);

        if (especialidades.length === 0) {
            throw new Error(
                'La especialidad no existe o se encuentra inactiva.'
            );
        }

        const [result] = await connection.query(`
            UPDATE Medico
            SET
                id_usuario = ?,
                id_especialidad = ?,
                colegiatura = ?,
                experiencia_anios = ?,
                descripcion_profesional = ?,
                estado = ?
            WHERE id_doctor = ?
        `, [
            medico.id_usuario,
            medico.id_especialidad,
            medico.colegiatura,
            medico.experiencia_anios,
            medico.descripcion_profesional,
            medico.estado,
            idMedico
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
// ELIMINAR MÉDICO
// Conserva la integridad de citas y horarios.
// ============================================================

const eliminarMedico = async (id) => {
    const idMedico = validarId(
        id,
        'El ID del médico'
    );

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [medicos] = await connection.query(`
            SELECT id_doctor
            FROM Medico
            WHERE id_doctor = ?
            FOR UPDATE
        `, [idMedico]);

        if (medicos.length === 0) {
            throw new Error('El médico no existe.');
        }

        const [citas] = await connection.query(`
            SELECT id_cita
            FROM citas
            WHERE id_doctor = ?
            LIMIT 1
        `, [idMedico]);

        if (citas.length > 0) {
            throw new Error(
                'No se puede eliminar un médico que tiene citas registradas. Cambia su estado a Suspendido.'
            );
        }

        const [horarios] = await connection.query(`
            SELECT id_horario
            FROM Horario
            WHERE id_doctor = ?
            LIMIT 1
        `, [idMedico]);

        if (horarios.length > 0) {
            throw new Error(
                'No se puede eliminar un médico que tiene horarios registrados. Primero administra sus horarios.'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Medico
            WHERE id_doctor = ?
        `, [idMedico]);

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
    listarMedicos,
    listarMedicosPorEspecialidad,
    obtenerMedicoPorId,
    crearMedico,
    actualizarMedico,
    eliminarMedico
};
