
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

const validarDatosPaciente = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del paciente.');
    }

    const id_usuario = validarId(
        datos.id_usuario,
        'El ID del usuario'
    );

    const sexosPermitidos = ['M', 'F', 'Otro'];

    let sexo = datos.sexo || null;

    if (sexo !== null && !sexosPermitidos.includes(sexo)) {
        throw new Error('El sexo indicado no es válido.');
    }

    const normalizarTexto = (valor) => {
        if (valor === undefined || valor === null || valor === '') {
            return null;
        }

        return String(valor).trim() || null;
    };

    return {
        id_usuario,
        tipo_sangre: normalizarTexto(datos.tipo_sangre),
        alergias_cronicas: normalizarTexto(datos.alergias_cronicas),
        observaciones_generales: normalizarTexto(
            datos.observaciones_generales
        ),
        sexo,
        direccion: normalizarTexto(datos.direccion)
    };
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_PACIENTES = `
    SELECT
        p.id_paciente,
        p.id_usuario,
        u.dni,
        u.nombre,
        u.apellido,
        u.correo,
        u.telefono,
        p.tipo_sangre,
        p.alergias_cronicas,
        p.observaciones_generales,
        p.sexo,
        p.direccion,
        p.fecha_registro
    FROM Paciente p
    INNER JOIN Usuario u
        ON p.id_usuario = u.id_usuario
`;

// ============================================================
// LISTAR PACIENTES
// ============================================================

const listarPacientes = async () => {
    const [rows] = await pool.query(`
        ${SELECT_PACIENTES}
        ORDER BY p.id_paciente DESC
    `);

    return rows;
};

// ============================================================
// OBTENER PACIENTE POR ID
// ============================================================

const obtenerPacientePorId = async (id) => {
    const idPaciente = validarId(
        id,
        'El ID del paciente'
    );

    const [rows] = await pool.query(`
        ${SELECT_PACIENTES}
        WHERE p.id_paciente = ?
        LIMIT 1
    `, [idPaciente]);

    return rows[0] || null;
};

// ============================================================
// OBTENER PACIENTE POR USUARIO
// ============================================================

const obtenerPacientePorUsuario = async (id_usuario) => {
    const idUsuario = validarId(
        id_usuario,
        'El ID del usuario'
    );

    const [rows] = await pool.query(`
        ${SELECT_PACIENTES}
        WHERE p.id_usuario = ?
        LIMIT 1
    `, [idUsuario]);

    return rows[0] || null;
};

// ============================================================
// CREAR PACIENTE
// ============================================================

const crearPaciente = async (datos) => {
    const paciente = validarDatosPaciente(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Verificar que el usuario exista y tenga rol paciente.
        const [usuarios] = await connection.query(`
            SELECT id_usuario, rol
            FROM Usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [paciente.id_usuario]);

        if (usuarios.length === 0) {
            throw new Error('El usuario indicado no existe.');
        }

        if (usuarios[0].rol !== 'paciente') {
            throw new Error(
                'El usuario debe tener el rol paciente para crear su perfil.'
            );
        }

        // Evitar perfiles duplicados.
        const [existentes] = await connection.query(`
            SELECT id_paciente
            FROM Paciente
            WHERE id_usuario = ?
            LIMIT 1
        `, [paciente.id_usuario]);

        if (existentes.length > 0) {
            throw new Error(
                'Este usuario ya tiene un perfil de paciente registrado.'
            );
        }

        const [result] = await connection.query(`
            INSERT INTO Paciente (
                id_usuario,
                tipo_sangre,
                alergias_cronicas,
                observaciones_generales,
                sexo,
                direccion
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            paciente.id_usuario,
            paciente.tipo_sangre,
            paciente.alergias_cronicas,
            paciente.observaciones_generales,
            paciente.sexo,
            paciente.direccion
        ]);

        await connection.commit();

        return {
            id_paciente: result.insertId,
            ...paciente,
            mensaje: 'Paciente registrado correctamente.'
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
// ACTUALIZAR PACIENTE
// ============================================================

const actualizarPaciente = async (id, datos) => {
    const idPaciente = validarId(
        id,
        'El ID del paciente'
    );

    const paciente = validarDatosPaciente(datos);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existentes] = await connection.query(`
            SELECT id_paciente, id_usuario
            FROM Paciente
            WHERE id_paciente = ?
            FOR UPDATE
        `, [idPaciente]);

        if (existentes.length === 0) {
            throw new Error('El paciente no existe.');
        }

        const [usuarios] = await connection.query(`
            SELECT id_usuario, rol
            FROM Usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [paciente.id_usuario]);

        if (usuarios.length === 0) {
            throw new Error('El usuario indicado no existe.');
        }

        if (usuarios[0].rol !== 'paciente') {
            throw new Error(
                'El usuario asociado debe tener el rol paciente.'
            );
        }

        // Evitar que otro paciente tenga asociado el mismo usuario.
        const [duplicados] = await connection.query(`
            SELECT id_paciente
            FROM Paciente
            WHERE id_usuario = ?
              AND id_paciente <> ?
            LIMIT 1
        `, [paciente.id_usuario, idPaciente]);

        if (duplicados.length > 0) {
            throw new Error(
                'Este usuario ya está asociado a otro paciente.'
            );
        }

        const [result] = await connection.query(`
            UPDATE Paciente
            SET
                id_usuario = ?,
                tipo_sangre = ?,
                alergias_cronicas = ?,
                observaciones_generales = ?,
                sexo = ?,
                direccion = ?
            WHERE id_paciente = ?
        `, [
            paciente.id_usuario,
            paciente.tipo_sangre,
            paciente.alergias_cronicas,
            paciente.observaciones_generales,
            paciente.sexo,
            paciente.direccion,
            idPaciente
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
// ELIMINAR PACIENTE
// Protege citas e historial clínico.
// ============================================================

const eliminarPaciente = async (id) => {
    const idPaciente = validarId(
        id,
        'El ID del paciente'
    );

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [pacientes] = await connection.query(`
            SELECT id_paciente
            FROM Paciente
            WHERE id_paciente = ?
            FOR UPDATE
        `, [idPaciente]);

        if (pacientes.length === 0) {
            throw new Error('El paciente no existe.');
        }

        // Comprobar citas registradas.
        const [citas] = await connection.query(`
            SELECT id_cita
            FROM Citas
            WHERE id_paciente = ?
            LIMIT 1
        `, [idPaciente]);

        if (citas.length > 0) {
            throw new Error(
                'No se puede eliminar un paciente que tiene citas registradas. Se debe conservar su historial médico.'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Paciente
            WHERE id_paciente = ?
        `, [idPaciente]);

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
    listarPacientes,
    obtenerPacientePorId,
    obtenerPacientePorUsuario,
    crearPaciente,
    actualizarPaciente,
    eliminarPaciente
};
