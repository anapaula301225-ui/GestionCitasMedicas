
const {
    listarPagos,
    listarPagosPorUsuario,
    obtenerPagoPorId,
    registrarPago,
    confirmarPago,
    rechazarPago,
    reintentarPago
} = require('../services/pagoService');

const {
    crearTurno
} = require('../services/turnoService');

const pool = require('../config/database');

// Solo se permiten métodos que ya tienen un flujo definido.
const metodosValidos = ['Yape', 'Plin', 'Efectivo'];

// ============================================================
// VALIDACIONES GENERALES
// ============================================================

const obtenerRol = (req) => {
    return String(req.usuario?.rol || '').toLowerCase().trim();
};

const obtenerIdUsuario = (req) => {
    return Number(req.usuario?.id_usuario);
};

const esAdministrador = (req) => obtenerRol(req) === 'admin';

const esPaciente = (req) => obtenerRol(req) === 'paciente';

const idValido = (id) => {
    return Number.isInteger(Number(id)) && Number(id) > 0;
};

const responderNoAutorizado = (res) => {
    return res.status(403).json({
        estado: 'ERROR',
        mensaje: 'No tienes permisos para realizar esta operación'
    });
};

const validarMetodoPago = (metodo) => {
    return metodosValidos.includes(String(metodo || '').trim());
};

// ============================================================
// VERIFICAR PROPIEDAD DE UNA CITA
// ============================================================

const verificarPropiedadCita = async (idCita, idUsuario) => {
    const [filas] = await pool.query(`
        SELECT
            c.id_cita,
            c.id_paciente,
            c.estado_cita,
            c.costo,
            p.id_usuario
        FROM Citas c
        INNER JOIN Paciente p
            ON p.id_paciente = c.id_paciente
        WHERE c.id_cita = ?
        LIMIT 1
    `, [idCita]);

    if (filas.length === 0) {
        return {
            existe: false,
            pertenece: false,
            cita: null
        };
    }

    const cita = filas[0];

    return {
        existe: true,
        pertenece: Number(cita.id_usuario) === Number(idUsuario),
        cita
    };
};

// ============================================================
// VERIFICAR PROPIEDAD DE UN PAGO
// ============================================================

const verificarPropiedadPago = async (idPago, idUsuario) => {
    const [filas] = await pool.query(`
        SELECT
            pa.id_pago,
            pa.id_cita,
            pa.estado_pago,
            c.id_paciente,
            p.id_usuario
        FROM Pagos pa
        INNER JOIN Citas c
            ON c.id_cita = pa.id_cita
        INNER JOIN Paciente p
            ON p.id_paciente = c.id_paciente
        WHERE pa.id_pago = ?
        LIMIT 1
    `, [idPago]);

    if (filas.length === 0) {
        return {
            existe: false,
            pertenece: false,
            pago: null
        };
    }

    const pago = filas[0];

    return {
        existe: true,
        pertenece: Number(pago.id_usuario) === Number(idUsuario),
        pago
    };
};

// ============================================================
// CREAR TURNO AUTOMÁTICAMENTE DESPUÉS DE CONFIRMAR EL PAGO
// ============================================================

const crearTurnoAutomaticamente = async (idCita) => {
    const [citas] = await pool.query(`
        SELECT
            id_cita,
            fecha,
            estado_cita
        FROM Citas
        WHERE id_cita = ?
        LIMIT 1
    `, [idCita]);

    if (citas.length === 0) {
        throw new Error('No se encontró la cita para generar el turno');
    }

    const cita = citas[0];

    if (cita.estado_cita !== 'Pagada') {
        throw new Error(
            `No se puede generar el turno porque la cita está en estado ${cita.estado_cita}`
        );
    }

    // Evitar duplicar turnos para una misma cita.
    const [turnosExistentes] = await pool.query(`
        SELECT
            id_turno,
            id_cita,
            grupo,
            numero_turno,
            fecha_turno,
            posicion_cola,
            estado
        FROM Turnos
        WHERE id_cita = ?
        LIMIT 1
    `, [idCita]);

    if (turnosExistentes.length > 0) {
        return {
            creado: false,
            existente: true,
            turno: turnosExistentes[0]
        };
    }

    // Calcular el siguiente número de turno para la fecha.
    const [ultimoTurno] = await pool.query(`
        SELECT
            COALESCE(MAX(numero_turno), 0) + 1 AS siguiente_numero
        FROM Turnos
        WHERE fecha_turno = ?
    `, [cita.fecha]);

    const siguienteNumero = Number(
        ultimoTurno[0].siguiente_numero
    );

    const grupo = 1;

    const resultado = await crearTurno({
        id_cita: Number(idCita),
        grupo,
        numero_turno: siguienteNumero,
        fecha_turno: cita.fecha,
        posicion_cola: siguienteNumero
    });

    let turnos = [];

    if (resultado?.insertId) {
        [turnos] = await pool.query(`
            SELECT
                id_turno,
                id_cita,
                grupo,
                numero_turno,
                fecha_turno,
                posicion_cola,
                estado,
                fecha_hora_asignacion
            FROM Turnos
            WHERE id_turno = ?
            LIMIT 1
        `, [resultado.insertId]);
    }

    // Recuperar el turno por cita si no se obtuvo por insertId.
    if (turnos.length === 0) {
        [turnos] = await pool.query(`
            SELECT
                id_turno,
                id_cita,
                grupo,
                numero_turno,
                fecha_turno,
                posicion_cola,
                estado,
                fecha_hora_asignacion
            FROM Turnos
            WHERE id_cita = ?
            LIMIT 1
        `, [idCita]);
    }

    if (turnos.length === 0) {
        throw new Error(
            'El turno fue solicitado, pero no se pudo recuperar'
        );
    }

    return {
        creado: true,
        existente: false,
        turno: turnos[0]
    };
};

// ============================================================
// INTENTAR GENERAR TURNO SIN INVALIDAR EL PAGO
// ============================================================

const intentarCrearTurno = async (idCita) => {
    try {
        const resultado = await crearTurnoAutomaticamente(idCita);

        return {
            turno: resultado,
            advertencia: null
        };

    } catch (error) {
        console.error('Error al generar turno:', error.message);

        return {
            turno: null,
            advertencia:
                'El pago fue confirmado, pero no se pudo generar el turno automáticamente. Se requiere verificar la asignación.'
        };
    }
};

// ============================================================
// GET /api/pagos
// ADMINISTRADOR: TODOS LOS PAGOS
// ============================================================

const obtenerTodos = async (req, res) => {
    try {
        if (!esAdministrador(req)) {
            return responderNoAutorizado(res);
        }

        const pagos = await listarPagos();

        return res.json({
            estado: 'OK',
            cantidad: pagos.length,
            pagos
        });

    } catch (error) {
        console.error('Error al listar pagos:', error);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los pagos'
        });
    }
};

// ============================================================
// GET /api/pagos/mis-pagos
// PACIENTE: SUS PROPIOS PAGOS
// ============================================================

const obtenerMisPagos = async (req, res) => {
    try {
        if (!esPaciente(req)) {
            return responderNoAutorizado(res);
        }

        const idUsuario = obtenerIdUsuario(req);

        if (!idValido(idUsuario)) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'La sesión no contiene un usuario válido'
            });
        }

        const pagos = await listarPagosPorUsuario(idUsuario);

        return res.json({
            estado: 'OK',
            cantidad: pagos.length,
            pagos
        });

    } catch (error) {
        console.error('Error al obtener mis pagos:', error);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener tus pagos'
        });
    }
};

// ============================================================
// GET /api/pagos/:id
// ============================================================

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del pago no es válido'
            });
        }

        let pago = null;

        if (esAdministrador(req)) {
            pago = await obtenerPagoPorId(id);

        } else if (esPaciente(req)) {
            const verificacion = await verificarPropiedadPago(
                id,
                obtenerIdUsuario(req)
            );

            if (!verificacion.existe) {
                return res.status(404).json({
                    estado: 'ERROR',
                    mensaje: 'Pago no encontrado'
                });
            }

            if (!verificacion.pertenece) {
                return responderNoAutorizado(res);
            }

            pago = await obtenerPagoPorId(id);

        } else {
            return responderNoAutorizado(res);
        }

        if (!pago) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Pago no encontrado'
            });
        }

        return res.json({
            estado: 'OK',
            pago
        });

    } catch (error) {
        console.error('Error al obtener pago:', error);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el pago'
        });
    }
};

// ============================================================
// POST /api/pagos
// PACIENTE: REGISTRAR PAGO
// ============================================================

const registrar = async (req, res) => {
    try {
        if (!esPaciente(req)) {
            return responderNoAutorizado(res);
        }

        const idUsuario = obtenerIdUsuario(req);

        if (!idValido(idUsuario)) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'La sesión no contiene un usuario válido'
            });
        }

        const {
            id_cita,
            monto,
            metodo_pago,
            codigo_operacion,
            comprobante_url
        } = req.body;

        const metodoPago = String(metodo_pago || '').trim();

        if (
            !idValido(id_cita) ||
            monto === undefined ||
            monto === null ||
            !metodoPago
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'id_cita, monto y metodo_pago son obligatorios'
            });
        }

        const montoNumerico = Number(monto);

        if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El monto debe ser un número mayor que cero'
            });
        }

        if (!validarMetodoPago(metodoPago)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Método de pago no válido. Actualmente solo se permiten Yape, Plin y Efectivo.'
            });
        }

        if (
            ['Yape', 'Plin'].includes(metodoPago) &&
            !String(codigo_operacion || '').trim()
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Debes ingresar el código de operación'
            });
        }

        const verificacion = await verificarPropiedadCita(
            id_cita,
            idUsuario
        );

        if (!verificacion.existe) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No se encontró la cita seleccionada'
            });
        }

        if (!verificacion.pertenece) {
            return responderNoAutorizado(res);
        }

        const resultado = await registrarPago(
            Number(id_cita),
            montoNumerico,
            metodoPago,
            String(codigo_operacion || '').trim() || null,
            String(comprobante_url || '').trim() || null
        );

        // El turno se genera después de confirmar el pago.
        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Pago registrado correctamente',
            resultado,
            turno: null,
            advertencia: null
        });

    } catch (error) {
        console.error('Error al registrar pago:', error);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo registrar el pago'
        });
    }
};

// ============================================================
// PUT /api/pagos/:id/confirmar
// ADMINISTRADOR: CONFIRMAR PAGO
// ============================================================

const confirmar = async (req, res) => {
    try {
        if (!esAdministrador(req)) {
            return responderNoAutorizado(res);
        }

        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del pago no es válido'
            });
        }

        const idUsuarioCambio = obtenerIdUsuario(req);

        if (!idValido(idUsuarioCambio)) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'La sesión no contiene un usuario válido'
            });
        }

        // El procedimiento valida el método y estado del pago,
        // y confirma el pago junto con la cita.
        const resultado = await confirmarPago(
            Number(id),
            idUsuarioCambio
        );

        const pago = await obtenerPagoPorId(id);

        if (!pago) {
            return res.status(500).json({
                estado: 'ERROR',
                mensaje: 'El pago fue confirmado, pero no se pudo recuperar su información'
            });
        }

        if (pago.estado_pago !== 'Pagado') {
            return res.status(409).json({
                estado: 'ERROR',
                mensaje: 'El pago no figura como confirmado. No se generará el turno.'
            });
        }

        // Generar turno solamente después de confirmar el pago.
        const generacion = await intentarCrearTurno(pago.id_cita);

        return res.json({
            estado: 'OK',
            mensaje: 'Pago confirmado correctamente',
            resultado,
            turno: generacion.turno,
            advertencia: generacion.advertencia
        });

    } catch (error) {
        console.error('Error al confirmar pago:', error);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo confirmar el pago'
        });
    }
};

// ============================================================
// PUT /api/pagos/:id/rechazar
// ADMINISTRADOR: RECHAZAR PAGO
// ============================================================

const rechazar = async (req, res) => {
    try {
        if (!esAdministrador(req)) {
            return responderNoAutorizado(res);
        }

        const { id } = req.params;
        const { observacion } = req.body;

        if (!idValido(id)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del pago no es válido'
            });
        }

        const observacionLimpia = String(observacion || '').trim();

        if (!observacionLimpia) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Debes indicar el motivo del rechazo'
            });
        }

        if (observacionLimpia.length > 500) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'La observación no puede superar los 500 caracteres'
            });
        }

        const resultado = await rechazarPago(
            Number(id),
            observacionLimpia
        );

        return res.json({
            estado: 'OK',
            mensaje: 'Pago rechazado correctamente',
            resultado
        });

    } catch (error) {
        console.error('Error al rechazar pago:', error);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo rechazar el pago'
        });
    }
};

// ============================================================
// PUT /api/pagos/:id/reintentar
// PACIENTE: REINTENTAR PAGO RECHAZADO
// ============================================================

const reintentar = async (req, res) => {
    try {
        if (!esPaciente(req)) {
            return responderNoAutorizado(res);
        }

        const idUsuario = obtenerIdUsuario(req);
        const { id } = req.params;

        const {
            id_cita,
            monto,
            metodo_pago,
            codigo_operacion,
            comprobante_url
        } = req.body;

        const metodoPago = String(metodo_pago || '').trim();

        if (!idValido(idUsuario)) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'La sesión no contiene un usuario válido'
            });
        }

        if (!idValido(id) || !idValido(id_cita)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador del pago o de la cita no es válido'
            });
        }

        if (
            monto === undefined ||
            monto === null ||
            !metodoPago
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'monto y metodo_pago son obligatorios'
            });
        }

        const montoNumerico = Number(monto);

        if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El monto debe ser un número mayor que cero'
            });
        }

        if (!validarMetodoPago(metodoPago)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Método de pago no válido. Actualmente solo se permiten Yape, Plin y Efectivo.'
            });
        }

        if (
            ['Yape', 'Plin'].includes(metodoPago) &&
            !String(codigo_operacion || '').trim()
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Debes ingresar el código de operación'
            });
        }

        const verificacionPago = await verificarPropiedadPago(
            id,
            idUsuario
        );

        if (!verificacionPago.existe) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No se encontró el pago'
            });
        }

        if (!verificacionPago.pertenece) {
            return responderNoAutorizado(res);
        }

        const pagoActual = verificacionPago.pago;

        if (Number(pagoActual.id_cita) !== Number(id_cita)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'La cita indicada no corresponde al pago seleccionado'
            });
        }

        if (pagoActual.estado_pago !== 'Rechazado') {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Solamente se pueden reintentar pagos rechazados'
            });
        }

        const resultado = await reintentarPago(
            Number(id_cita),
            montoNumerico,
            metodoPago,
            String(codigo_operacion || '').trim() || null,
            String(comprobante_url || '').trim() || null
        );

        // No generar turnos durante un reintento.
        return res.json({
            estado: 'OK',
            mensaje: 'Pago reintentado correctamente',
            resultado,
            turno: null,
            advertencia: null
        });

    } catch (error) {
        console.error('Error al reintentar pago:', error);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo reintentar el pago'
        });
    }
};

// ============================================================
// EXPORTAR CONTROLADORES
// ============================================================

module.exports = {
    obtenerTodos,
    obtenerMisPagos,
    obtenerPorId,
    registrar,
    confirmar,
    rechazar,
    reintentar
};
