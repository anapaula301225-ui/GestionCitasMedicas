
const pool = require('../config/database');

// ============================================================
// VALIDACIONES
// ============================================================

const validarId = (id) => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('El ID del usuario no es válido.');
    }

    return numero;
};

const validarTexto = (valor, campo, maximo = 100) => {
    if (
        typeof valor !== 'string' ||
        !valor.trim()
    ) {
        throw new Error(`El campo ${campo} es obligatorio.`);
    }

    const texto = valor.trim();

    if (texto.length > maximo) {
        throw new Error(
            `El campo ${campo} no puede superar los ${maximo} caracteres.`
        );
    }

    return texto;
};

const validarFecha = (fecha) => {
    if (fecha === undefined || fecha === null || fecha === '') {
        return null;
    }

    if (typeof fecha !== 'string') {
        throw new Error('La fecha de nacimiento no es válida.');
    }

    const valor = fecha.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        throw new Error(
            'La fecha de nacimiento debe tener el formato YYYY-MM-DD.'
        );
    }

    const [anio, mes, dia] = valor.split('-').map(Number);
    const comprobacion = new Date(Date.UTC(anio, mes - 1, dia));

    if (
        comprobacion.getUTCFullYear() !== anio ||
        comprobacion.getUTCMonth() !== mes - 1 ||
        comprobacion.getUTCDate() !== dia
    ) {
        throw new Error('La fecha de nacimiento no es válida.');
    }

    if (comprobacion > new Date()) {
        throw new Error(
            'La fecha de nacimiento no puede ser futura.'
        );
    }

    return valor;
};

// ============================================================
// OBTENER PERFIL POR ID
// ============================================================

const obtenerPerfilPorId = async (id) => {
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

// ============================================================
// ACTUALIZAR PERFIL POR ID
// ============================================================

const actualizarPerfilPorId = async (id, datos) => {
    const idUsuario = validarId(id);

    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del perfil.');
    }

    const dni = validarTexto(datos.dni, 'DNI', 15);
    const nombre = validarTexto(datos.nombre, 'nombre', 100);
    const apellido = validarTexto(datos.apellido, 'apellido', 100);

    const correo = datos.correo
        ? String(datos.correo).trim().toLowerCase()
        : null;

    const telefono = datos.telefono
        ? String(datos.telefono).trim()
        : null;

    const fechaNacimiento = validarFecha(
        datos.fecha_nacimiento
    );

    if (dni.length < 8) {
        throw new Error('El DNI debe tener al menos 8 caracteres.');
    }

    if (correo) {
        if (
            correo.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
        ) {
            throw new Error('El correo electrónico no es válido.');
        }
    }

    if (telefono && telefono.length > 15) {
        throw new Error(
            'El teléfono no puede superar los 15 caracteres.'
        );
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Verificar que el usuario exista.
        const [usuarios] = await connection.query(`
            SELECT id_usuario
            FROM usuario
            WHERE id_usuario = ?
            FOR UPDATE
        `, [idUsuario]);

        if (usuarios.length === 0) {
            throw new Error('El usuario no existe.');
        }

        // Evitar DNI duplicado.
        const [dniExistente] = await connection.query(`
            SELECT id_usuario
            FROM usuario
            WHERE dni = ?
              AND id_usuario <> ?
            LIMIT 1
        `, [dni, idUsuario]);

        if (dniExistente.length > 0) {
            throw new Error(
                'El DNI ingresado ya está registrado por otro usuario.'
            );
        }

        // Evitar correo duplicado.
        if (correo) {
            const [correoExistente] = await connection.query(`
                SELECT id_usuario
                FROM usuario
                WHERE correo = ?
                  AND id_usuario <> ?
                LIMIT 1
            `, [correo, idUsuario]);

            if (correoExistente.length > 0) {
                throw new Error(
                    'El correo ingresado ya está registrado por otro usuario.'
                );
            }
        }

        const [resultado] = await connection.query(`
            UPDATE usuario
            SET
                dni = ?,
                nombre = ?,
                apellido = ?,
                correo = ?,
                telefono = ?,
                fecha_nacimiento = ?
            WHERE id_usuario = ?
        `, [
            dni,
            nombre,
            apellido,
            correo,
            telefono,
            fechaNacimiento,
            idUsuario
        ]);

        await connection.commit();

        return resultado;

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
    obtenerPerfilPorId,
    actualizarPerfilPorId
};
