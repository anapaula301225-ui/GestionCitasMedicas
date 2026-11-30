const pool = require('../config/database');

const listarAuditorias = async () => {
    const [rows] = await pool.query(`
        SELECT
            a.id_auditoria,
            a.id_cita,
            a.estado_anterior,
            a.estado_nuevo,
            a.fecha_cambio,
            a.id_usuario_cambio,
            CONCAT(u.nombre, ' ', u.apellido) AS usuario_cambio
        FROM auditoria_citas a
        LEFT JOIN usuario u
            ON u.id_usuario = a.id_usuario_cambio
        ORDER BY a.fecha_cambio DESC, a.id_auditoria DESC
    `);

    return rows;
};

const obtenerAuditoriaPorId = async (id) => {
    const [rows] = await pool.query(`
        SELECT
            a.id_auditoria,
            a.id_cita,
            a.estado_anterior,
            a.estado_nuevo,
            a.fecha_cambio,
            a.id_usuario_cambio,
            CONCAT(u.nombre, ' ', u.apellido) AS usuario_cambio
        FROM auditoria_citas a
        LEFT JOIN usuario u
            ON u.id_usuario = a.id_usuario_cambio
        WHERE a.id_auditoria = ?
    `, [id]);

    return rows[0];
};

const listarAuditoriasPorCita = async (idCita) => {
    const [rows] = await pool.query(`
        SELECT
            a.id_auditoria,
            a.id_cita,
            a.estado_anterior,
            a.estado_nuevo,
            a.fecha_cambio,
            a.id_usuario_cambio,
            CONCAT(u.nombre, ' ', u.apellido) AS usuario_cambio
        FROM auditoria_citas a
        LEFT JOIN usuario u
            ON u.id_usuario = a.id_usuario_cambio
        WHERE a.id_cita = ?
        ORDER BY a.fecha_cambio ASC, a.id_auditoria ASC
    `, [idCita]);

    return rows;
};

const listarAuditoriasPorUsuario = async (idUsuario) => {
    const [rows] = await pool.query(`
        SELECT
            a.id_auditoria,
            a.id_cita,
            a.estado_anterior,
            a.estado_nuevo,
            a.fecha_cambio,
            a.id_usuario_cambio,
            CONCAT(u.nombre, ' ', u.apellido) AS usuario_cambio
        FROM auditoria_citas a
        LEFT JOIN usuario u
            ON u.id_usuario = a.id_usuario_cambio
        WHERE a.id_usuario_cambio = ?
        ORDER BY a.fecha_cambio DESC, a.id_auditoria DESC
    `, [idUsuario]);

    return rows;
};

module.exports = {
    listarAuditorias,
    obtenerAuditoriaPorId,
    listarAuditoriasPorCita,
    listarAuditoriasPorUsuario
};