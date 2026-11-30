const pool = require('../config/database');

const normalizarRol = (rol) =>
    String(rol || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const ROLES_MEDICO = ['DOCTOR', 'MEDICO'];

const denegar = (res) =>
    res.status(403).json({
        estado: 'ERROR',
        mensaje: 'No tienes permiso para acceder a este recurso'
    });

const errorInterno = (res, error) => {
    console.error('Error en validación de propiedad:', error.message);

    return res.status(500).json({
        estado: 'ERROR',
        mensaje: 'No se pudo validar el acceso al recurso'
    });
};

// ==========================================================
// Solo el propio usuario (o ADMIN) puede usar la ruta.
// Ejemplo: /notificaciones/usuario/:idUsuario
// ==========================================================
const soloPropioUsuario = (parametro = 'idUsuario') => (req, res, next) => {
    if (normalizarRol(req.usuario?.rol) === 'ADMIN') {
        return next();
    }

    const idSolicitado = Number(req.params[parametro]);
    const idToken = Number(req.usuario?.id_usuario);

    if (Number.isInteger(idSolicitado) && idSolicitado === idToken) {
        return next();
    }

    return denegar(res);
};

// ==========================================================
// Solo el dueño de la notificación (o ADMIN).
// Usa req.params.id como id_notificacion.
// ==========================================================
const propietarioNotificacion = async (req, res, next) => {
    try {
        if (normalizarRol(req.usuario?.rol) === 'ADMIN') {
            return next();
        }

        const [rows] = await pool.query(
            `SELECT id_usuario
             FROM Notificacion
             WHERE id_notificacion = ?
             LIMIT 1`,
            [req.params.id]
        );

        if (!rows.length) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Notificación no encontrada'
            });
        }

        if (Number(rows[0].id_usuario) !== Number(req.usuario?.id_usuario)) {
            return denegar(res);
        }

        next();
    } catch (error) {
        return errorInterno(res, error);
    }
};

// ==========================================================
// Acceso a un historial según la cita a la que pertenece.
//
// origen:
//   'historial' -> req.params.id      (id_historial)
//   'cita'      -> req.params.idCita  (id_cita)
//   'body'      -> req.body.id_cita   (id_cita)
//
// opciones:
//   permitirPaciente (true)  el paciente de la cita puede pasar
//   permitirMedico   (true)  el médico de la cita puede pasar
//   permitirAdmin    (true)  el administrador puede pasar
// ==========================================================
const autorizarAccesoCita = (origen, opciones = {}) => {
    const {
        permitirPaciente = true,
        permitirMedico = true,
        permitirAdmin = true
    } = opciones;

    return async (req, res, next) => {
        try {
            const rol = normalizarRol(req.usuario?.rol);
            const idUsuario = Number(req.usuario?.id_usuario);

            let valor;

            if (origen === 'historial') {
                valor = req.params.id;
            } else if (origen === 'cita') {
                valor = req.params.idCita;
            } else {
                valor = req.body?.id_cita;
            }

            const id = Number(valor);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'El identificador no es válido'
                });
            }

            if (rol === 'ADMIN' && permitirAdmin) {
                return next();
            }

            const consulta = origen === 'historial'
                ? `SELECT p.id_usuario AS usuario_paciente,
                          m.id_usuario AS usuario_medico
                   FROM Historial_de_citas h
                   INNER JOIN Citas c ON h.id_cita = c.id_cita
                   INNER JOIN Paciente p ON c.id_paciente = p.id_paciente
                   INNER JOIN Medico m ON c.id_doctor = m.id_doctor
                   WHERE h.id_historial = ?
                   LIMIT 1`
                : `SELECT p.id_usuario AS usuario_paciente,
                          m.id_usuario AS usuario_medico
                   FROM Citas c
                   INNER JOIN Paciente p ON c.id_paciente = p.id_paciente
                   INNER JOIN Medico m ON c.id_doctor = m.id_doctor
                   WHERE c.id_cita = ?
                   LIMIT 1`;

            const [rows] = await pool.query(consulta, [id]);

            if (!rows.length) {
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: origen === 'historial'
                        ? 'Historial no encontrado'
                        : 'Cita no encontrada'
                });
            }

            const { usuario_paciente, usuario_medico } = rows[0];

            if (
                permitirMedico &&
                ROLES_MEDICO.includes(rol) &&
                Number(usuario_medico) === idUsuario
            ) {
                return next();
            }

            if (
                permitirPaciente &&
                rol === 'PACIENTE' &&
                Number(usuario_paciente) === idUsuario
            ) {
                return next();
            }

            return denegar(res);
        } catch (error) {
            return errorInterno(res, error);
        }
    };
};

module.exports = {
    soloPropioUsuario,
    propietarioNotificacion,
    autorizarAccesoCita
};