
const crypto = require('crypto');
const pool = require('../config/database');

const MINUTOS_VALIDEZ = 30;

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

const validarCorreo = (correo) => {
    if (
        typeof correo !== 'string' ||
        !correo.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())
    ) {
        throw new Error('El correo electrónico no es válido.');
    }

    return correo.trim().toLowerCase();
};

const validarToken = (token) => {
    if (
        typeof token !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(token)
    ) {
        throw new Error('El token de recuperación no es válido.');
    }

    return token;
};

const validarPasswordHash = (passwordHash) => {
    if (
        typeof passwordHash !== 'string' ||
        !passwordHash.trim() ||
        passwordHash.length > 255
    ) {
        throw new Error('El hash de la contraseña no es válido.');
    }

    return passwordHash.trim();
};

// ============================================================
// GENERAR HASH DEL TOKEN
// ============================================================

const hashToken = (token) => {
    return crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
};

// ============================================================
// BUSCAR USUARIO ACTIVO POR CORREO
// ============================================================

const buscarUsuarioActivoPorCorreo = async (correo) => {
    const correoValidado = validarCorreo(correo);

    const [rows] = await pool.query(`
        SELECT
            id_usuario,
            nombre,
            correo
        FROM usuario
        WHERE LOWER(correo) = ?
          AND estado = 'Activo'
        LIMIT 1
    `, [correoValidado]);

    return rows[0] || null;
};

// ============================================================
// CREAR TOKEN DE RECUPERACIÓN
// Invalida tokens anteriores y crea uno nuevo.
// ============================================================

const crearTokenReset = async (idUsuario) => {
    const id = validarId(idUsuario);

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);

    const conexion = await pool.getConnection();

    try {
        await conexion.beginTransaction();

        const [usuarios] = await conexion.query(`
            SELECT id_usuario
            FROM usuario
            WHERE id_usuario = ?
              AND estado = 'Activo'
            LIMIT 1
            FOR UPDATE
        `, [id]);

        if (usuarios.length === 0) {
            throw new Error(
                'No se puede generar un token para este usuario.'
            );
        }

        // Invalidar tokens anteriores.
        await conexion.query(`
            UPDATE password_reset
            SET usado = 1
            WHERE id_usuario = ?
              AND usado = 0
        `, [id]);

        // Registrar nuevo token.
        await conexion.query(`
            INSERT INTO password_reset (
                id_usuario,
                token_hash,
                expira_en
            )
            VALUES (
                ?,
                ?,
                DATE_ADD(NOW(), INTERVAL ? MINUTE)
            )
        `, [
            id,
            tokenHash,
            MINUTOS_VALIDEZ
        ]);

        await conexion.commit();

        return token;

    } catch (error) {
        try {
            await conexion.rollback();
        } catch (_) {}

        throw error;

    } finally {
        conexion.release();
    }
};

// ============================================================
// CONSUMIR TOKEN Y CAMBIAR CONTRASEÑA
// El token solo puede utilizarse una vez.
// ============================================================

const consumirTokenYCambiarPassword = async (
    token,
    passwordHash
) => {
    const tokenValidado = validarToken(token);
    const hashValidado = validarPasswordHash(passwordHash);

    const tokenHash = hashToken(tokenValidado);

    const conexion = await pool.getConnection();

    try {
        await conexion.beginTransaction();

        // Buscar y bloquear token.
        const [rows] = await conexion.query(`
            SELECT
                id_reset,
                id_usuario
            FROM password_reset
            WHERE token_hash = ?
              AND usado = 0
              AND expira_en > NOW()
            LIMIT 1
            FOR UPDATE
        `, [tokenHash]);

        if (rows.length === 0) {
            await conexion.rollback();
            return false;
        }

        const {
            id_reset,
            id_usuario
        } = rows[0];

        // Verificar que el usuario siga activo.
        const [usuarios] = await conexion.query(`
            SELECT id_usuario
            FROM usuario
            WHERE id_usuario = ?
              AND estado = 'Activo'
            LIMIT 1
            FOR UPDATE
        `, [id_usuario]);

        if (usuarios.length === 0) {
            await conexion.rollback();
            return false;
        }

        // Actualizar contraseña.
        const [resultado] = await conexion.query(`
            UPDATE usuario
            SET password_hash = ?
            WHERE id_usuario = ?
        `, [
            hashValidado,
            id_usuario
        ]);

        if (resultado.affectedRows !== 1) {
            throw new Error(
                'No se pudo actualizar la contraseña del usuario.'
            );
        }

        // Marcar token utilizado.
        await conexion.query(`
            UPDATE password_reset
            SET usado = 1
            WHERE id_reset = ?
        `, [id_reset]);

        // Invalidar otros tokens pendientes.
        await conexion.query(`
            UPDATE password_reset
            SET usado = 1
            WHERE id_usuario = ?
              AND usado = 0
        `, [id_usuario]);

        await conexion.commit();

        return true;

    } catch (error) {
        try {
            await conexion.rollback();
        } catch (_) {}

        throw error;

    } finally {
        conexion.release();
    }
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    buscarUsuarioActivoPorCorreo,
    crearTokenReset,
    consumirTokenYCambiarPassword
};
