
const pool = require('../config/database');

// ======================================================
// VALIDACIONES
// ======================================================

const validarId = (id) => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('El ID del usuario no es válido.');
    }

    return numero;
};

const validarDatosPerfil = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del usuario.');
    }

    const dni = String(datos.dni || '').trim();
    const nombre = String(datos.nombre || '').trim();
    const apellido = String(datos.apellido || '').trim();

    if (!dni || !nombre || !apellido) {
        throw new Error('DNI, nombre y apellido son obligatorios.');
    }

    if (dni.length > 15) {
        throw new Error('El DNI no puede superar los 15 caracteres.');
    }

    if (
        nombre.length < 2 || nombre.length > 100 ||
        apellido.length < 2 || apellido.length > 100
    ) {
        throw new Error('El nombre y apellido deben tener entre 2 y 100 caracteres.');
    }

    const correo = datos.correo
        ? String(datos.correo).trim().toLowerCase()
        : null;

    if (
        correo &&
        (
            correo.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
        )
    ) {
        throw new Error('El correo electrónico no tiene un formato válido.');
    }

    const telefono = datos.telefono
        ? String(datos.telefono).trim()
        : null;

    if (telefono && telefono.length > 15) {
        throw new Error('El teléfono no puede superar los 15 caracteres.');
    }

    const fechaNacimiento = datos.fecha_nacimiento || null;

    if (fechaNacimiento) {
        if (
            typeof fechaNacimiento !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)
        ) {
            throw new Error('La fecha de nacimiento no es válida.');
        }

        const fecha = new Date(`${fechaNacimiento}T00:00:00`);

        if (
            Number.isNaN(fecha.getTime()) ||
            fecha.toISOString().slice(0, 10) !== fechaNacimiento
        ) {
            throw new Error('La fecha de nacimiento no es válida.');
        }

        if (fechaNacimiento > new Date().toISOString().slice(0, 10)) {
            throw new Error('La fecha de nacimiento no puede ser futura.');
        }
    }

    return {
        dni,
        nombre,
        apellido,
        correo,
        telefono,
        fecha_nacimiento: fechaNacimiento
    };
};

// ======================================================
// REGISTRAR PACIENTE
// Utiliza sp_RegistrarUsuario (12 parámetros).
// El procedimiento crea también paciente y usuario_logs.
// ======================================================

const registrarUsuario = async (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del registro.');
    }

    const perfil = validarDatosPerfil(datos);
    const passwordHash = datos.password_hash;

    if (
        typeof passwordHash !== 'string' ||
        !passwordHash.trim() ||
        passwordHash.length > 255
    ) {
        throw new Error('La contraseña cifrada no es válida.');
    }

    const [resultados] = await pool.query(
        'CALL sp_RegistrarUsuario(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
            perfil.dni,
            perfil.nombre,
            perfil.apellido,
            perfil.correo,
            passwordHash,
            'paciente',
            perfil.telefono,
            perfil.fecha_nacimiento,
            null,
            null,
            null,
            null
        ]
    );

    return resultados[0] || [];
};

// ======================================================
// OBTENER USUARIO POR DNI
// Incluye password_hash para autenticación.
// ======================================================

const obtenerUsuarioPorDni = async (dni) => {
    if (!dni || typeof dni !== 'string') {
        throw new Error('Debes proporcionar un DNI válido.');
    }

    const [rows] = await pool.query(`
        SELECT
            id_usuario,
            dni,
            nombre,
            apellido,
            correo,
            password_hash,
            rol,
            telefono,
            fecha_nacimiento,
            estado
        FROM usuario
        WHERE dni = ?
        LIMIT 1
    `, [dni.trim()]);

    return rows;
};

// ======================================================
// OBTENER USUARIO POR ID
// No devuelve password_hash.
// ======================================================

const obtenerUsuarioPorId = async (id) => {
    const idUsuario = validarId(id);

    const [rows] = await pool.query(`
        SELECT
            id_usuario,
            dni,
            nombre,
            apellido,
            correo,
            telefono,
            fecha_nacimiento,
            rol,
            estado
        FROM usuario
        WHERE id_usuario = ?
        LIMIT 1
    `, [idUsuario]);

    return rows[0] || null;
};

// ======================================================
// ACTUALIZAR PERFIL
// ======================================================

const actualizarPerfilUsuario = async (id, datos) => {
    const idUsuario = validarId(id);
    const perfil = validarDatosPerfil(datos);

    const conexion = await pool.getConnection();

    try {
        await conexion.beginTransaction();

        const [usuarios] = await conexion.query(`
            SELECT id_usuario
            FROM usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [idUsuario]);

        if (!usuarios.length) {
            throw new Error('El usuario no existe.');
        }

        const [duplicados] = await conexion.query(`
            SELECT id_usuario
            FROM usuario
            WHERE (
                dni = ?
                OR (correo = ? AND ? IS NOT NULL)
            )
            AND id_usuario <> ?
            LIMIT 1
        `, [
            perfil.dni,
            perfil.correo,
            perfil.correo,
            idUsuario
        ]);

        if (duplicados.length) {
            throw new Error('El DNI o correo ya está registrado por otro usuario.');
        }

        const parametros = [
            perfil.dni,
            perfil.nombre,
            perfil.apellido,
            perfil.correo,
            perfil.telefono,
            perfil.fecha_nacimiento
        ];

        let sql = `
            UPDATE usuario
            SET
                dni = ?,
                nombre = ?,
                apellido = ?,
                correo = ?,
                telefono = ?,
                fecha_nacimiento = ?
        `;

        if (datos.password_hash !== undefined && datos.password_hash !== null) {
            if (
                typeof datos.password_hash !== 'string' ||
                !datos.password_hash.trim() ||
                datos.password_hash.length > 255
            ) {
                throw new Error('El nuevo hash de contraseña no es válido.');
            }

            sql += ', password_hash = ?';
            parametros.push(datos.password_hash);
        }

        sql += ' WHERE id_usuario = ?';
        parametros.push(idUsuario);

        const [resultado] = await conexion.query(sql, parametros);

        await conexion.commit();

        return resultado;

    } catch (error) {
        try {
            await conexion.rollback();
        } catch (_) {}

        throw error;

    } finally {
        conexion.release();
    }
};

// ======================================================
// EXPORTACIONES
// ======================================================

module.exports = {
    registrarUsuario,
    obtenerUsuarioPorDni,
    obtenerUsuarioPorId,
    actualizarPerfilUsuario
};
