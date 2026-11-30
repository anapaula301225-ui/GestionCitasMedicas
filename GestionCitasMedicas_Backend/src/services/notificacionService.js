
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

const validarDatos = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos de la notificación.');
    }

    const id_usuario = validarId(
        datos.id_usuario,
        'El ID del usuario'
    );

    const id_cita = datos.id_cita
        ? validarId(datos.id_cita, 'El ID de la cita')
        : null;

    if (
        typeof datos.mensaje !== 'string' ||
        !datos.mensaje.trim()
    ) {
        throw new Error('El mensaje de la notificación es obligatorio.');
    }

    const leido = datos.leido === undefined
        ? 0
        : Number(datos.leido);

    if (![0, 1].includes(leido)) {
        throw new Error('El estado de lectura no es válido.');
    }

    return {
        id_usuario,
        id_cita,
        mensaje: datos.mensaje.trim(),
        leido
    };
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_NOTIFICACIONES = `
    SELECT
        n.id_notificacion,
        n.id_usuario,
        CONCAT(u.nombre, ' ', u.apellido) AS usuario,
        n.id_cita,
        n.mensaje,
        n.fecha_envio,
        n.leido
    FROM Notificacion n
    INNER JOIN Usuario u
        ON n.id_usuario = u.id_usuario
`;

// ============================================================
// LISTAR TODAS LAS NOTIFICACIONES
// ============================================================

const listarNotificaciones = async () => {
    const [rows] = await pool.query(`
        ${SELECT_NOTIFICACIONES}
        ORDER BY n.fecha_envio DESC
    `);

    return rows;
};

// ============================================================
// OBTENER NOTIFICACIÓN POR ID
// ============================================================

const obtenerNotificacionPorId = async (id) => {
    const idNotificacion = validarId(
        id,
        'El ID de la notificación'
    );

    const [rows] = await pool.query(`
        ${SELECT_NOTIFICACIONES}
        WHERE n.id_notificacion = ?
        LIMIT 1
    `, [idNotificacion]);

    return rows[0] || null;
};

// ============================================================
// CREAR NOTIFICACIÓN
// ============================================================

const crearNotificacion = async (datos) => {
    const notificacion = validarDatos(datos);

    // Verificar que el usuario exista.
    const [usuarios] = await pool.query(`
        SELECT id_usuario
        FROM Usuario
        WHERE id_usuario = ?
        LIMIT 1
    `, [notificacion.id_usuario]);

    if (usuarios.length === 0) {
        throw new Error('El usuario destinatario no existe.');
    }

    // Verificar la cita cuando se proporciona.
    if (notificacion.id_cita !== null) {
        const [citas] = await pool.query(`
            SELECT id_cita
            FROM citas
            WHERE id_cita = ?
            LIMIT 1
        `, [notificacion.id_cita]);

        if (citas.length === 0) {
            throw new Error('La cita relacionada no existe.');
        }
    }

    const [result] = await pool.query(`
        INSERT INTO Notificacion (
            id_usuario,
            id_cita,
            mensaje,
            leido
        )
        VALUES (?, ?, ?, ?)
    `, [
        notificacion.id_usuario,
        notificacion.id_cita,
        notificacion.mensaje,
        notificacion.leido
    ]);

    return {
        id_notificacion: result.insertId,
        ...notificacion,
        mensaje_respuesta: 'Notificación creada correctamente.'
    };
};

// ============================================================
// ACTUALIZAR NOTIFICACIÓN
// ============================================================

const actualizarNotificacion = async (id, datos) => {
    const idNotificacion = validarId(
        id,
        'El ID de la notificación'
    );

    const notificacion = validarDatos(datos);

    const [existentes] = await pool.query(`
        SELECT id_notificacion
        FROM Notificacion
        WHERE id_notificacion = ?
        LIMIT 1
    `, [idNotificacion]);

    if (existentes.length === 0) {
        throw new Error('La notificación no existe.');
    }

    const [usuarios] = await pool.query(`
        SELECT id_usuario
        FROM Usuario
        WHERE id_usuario = ?
        LIMIT 1
    `, [notificacion.id_usuario]);

    if (usuarios.length === 0) {
        throw new Error('El usuario destinatario no existe.');
    }

    if (notificacion.id_cita !== null) {
        const [citas] = await pool.query(`
            SELECT id_cita
            FROM citas
            WHERE id_cita = ?
            LIMIT 1
        `, [notificacion.id_cita]);

        if (citas.length === 0) {
            throw new Error('La cita relacionada no existe.');
        }
    }

    const [result] = await pool.query(`
        UPDATE Notificacion
        SET
            id_usuario = ?,
            id_cita = ?,
            mensaje = ?,
            leido = ?
        WHERE id_notificacion = ?
    `, [
        notificacion.id_usuario,
        notificacion.id_cita,
        notificacion.mensaje,
        notificacion.leido,
        idNotificacion
    ]);

    return result;
};

// ============================================================
// ELIMINAR NOTIFICACIÓN
// ============================================================

const eliminarNotificacion = async (id) => {
    const idNotificacion = validarId(
        id,
        'El ID de la notificación'
    );

    const [result] = await pool.query(`
        DELETE FROM Notificacion
        WHERE id_notificacion = ?
    `, [idNotificacion]);

    if (result.affectedRows === 0) {
        throw new Error('La notificación no existe.');
    }

    return result;
};

// ============================================================
// MARCAR COMO LEÍDA
// ============================================================

const marcarLeida = async (id) => {
    const idNotificacion = validarId(
        id,
        'El ID de la notificación'
    );

    const [result] = await pool.query(`
        UPDATE Notificacion
        SET leido = 1
        WHERE id_notificacion = ?
    `, [idNotificacion]);

    if (result.affectedRows === 0) {
        throw new Error('La notificación no existe.');
    }

    return result;
};

// ============================================================
// MARCAR COMO NO LEÍDA
// ============================================================

const marcarNoLeida = async (id) => {
    const idNotificacion = validarId(
        id,
        'El ID de la notificación'
    );

    const [result] = await pool.query(`
        UPDATE Notificacion
        SET leido = 0
        WHERE id_notificacion = ?
    `, [idNotificacion]);

    if (result.affectedRows === 0) {
        throw new Error('La notificación no existe.');
    }

    return result;
};

// ============================================================
// LISTAR NOTIFICACIONES DE UN USUARIO
// ============================================================

const listarPorUsuario = async (idUsuario) => {
    const id = validarId(
        idUsuario,
        'El ID del usuario'
    );

    const [rows] = await pool.query(`
        SELECT
            n.id_notificacion,
            n.id_usuario,
            n.id_cita,
            n.mensaje,
            n.fecha_envio,
            n.leido
        FROM Notificacion n
        WHERE n.id_usuario = ?
        ORDER BY n.fecha_envio DESC
    `, [id]);

    return rows;
};

// ============================================================
// LISTAR NOTIFICACIONES NO LEÍDAS
// ============================================================

const listarNoLeidas = async (idUsuario) => {
    const id = validarId(
        idUsuario,
        'El ID del usuario'
    );

    const [rows] = await pool.query(`
        SELECT
            n.id_notificacion,
            n.id_usuario,
            n.id_cita,
            n.mensaje,
            n.fecha_envio,
            n.leido
        FROM Notificacion n
        WHERE n.id_usuario = ?
          AND n.leido = 0
        ORDER BY n.fecha_envio DESC
    `, [id]);

    return rows;
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    listarNotificaciones,
    obtenerNotificacionPorId,
    crearNotificacion,
    actualizarNotificacion,
    eliminarNotificacion,
    marcarLeida,
    marcarNoLeida,
    listarPorUsuario,
    listarNoLeidas
};
