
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

const validarAccion = (accion) => {
    if (
        typeof accion !== 'string' ||
        !accion.trim()
    ) {
        throw new Error('La acción es obligatoria.');
    }

    return accion.trim();
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_LOGS = `
    SELECT
        l.id_log,
        l.id_usuario,
        CONCAT(u.nombre, ' ', u.apellido) AS usuario,
        l.fecha_hora,
        l.accion,
        l.dispositivo,
        l.ip,
        l.navegador
    FROM usuario_logs l
    INNER JOIN usuario u
        ON u.id_usuario = l.id_usuario
`;

// ============================================================
// LISTAR TODOS LOS LOGS
// ============================================================

const listarLogs = async () => {
    const [rows] = await pool.query(`
        ${SELECT_LOGS}
        ORDER BY l.fecha_hora DESC, l.id_log DESC
    `);

    return rows;
};

// ============================================================
// OBTENER LOG POR ID
// ============================================================

const obtenerLogPorId = async (id) => {
    const idLog = validarId(id, 'El ID del registro');

    const [rows] = await pool.query(`
        ${SELECT_LOGS}
        WHERE l.id_log = ?
        LIMIT 1
    `, [idLog]);

    return rows[0] || null;
};

// ============================================================
// LISTAR LOGS POR USUARIO
// ============================================================

const listarLogsPorUsuario = async (idUsuario) => {
    const id = validarId(idUsuario, 'El ID del usuario');

    const [rows] = await pool.query(`
        ${SELECT_LOGS}
        WHERE l.id_usuario = ?
        ORDER BY l.fecha_hora DESC, l.id_log DESC
    `, [id]);

    return rows;
};

// ============================================================
// LISTAR LOGS POR ACCIÓN
// ============================================================

const listarLogsPorAccion = async (accion) => {
    const accionValidada = validarAccion(accion);

    const [rows] = await pool.query(`
        ${SELECT_LOGS}
        WHERE l.accion = ?
        ORDER BY l.fecha_hora DESC, l.id_log DESC
    `, [accionValidada]);

    return rows;
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    listarLogs,
    obtenerLogPorId,
    listarLogsPorUsuario,
    listarLogsPorAccion
};
