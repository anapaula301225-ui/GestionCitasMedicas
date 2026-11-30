
const pool = require('../config/database');

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_PAGOS = `
    SELECT
        p.id_pago,
        c.id_cita,
        c.fecha,
        c.hora,
        COALESCE(p.monto, c.costo) AS monto,
        p.fecha_registro,
        p.fecha_pago,
        p.metodo_pago,
        COALESCE(p.estado_pago, 'Pendiente') AS estado_pago,
        p.codigo_operacion,
        p.comprobante_url,
        p.observacion,
        c.estado_cita,
        c.id_paciente,
        CONCAT(up.nombre, ' ', up.apellido) AS paciente,
        c.id_doctor,
        CONCAT(ud.nombre, ' ', ud.apellido) AS medico
    FROM citas c
    INNER JOIN paciente pa
        ON c.id_paciente = pa.id_paciente
    INNER JOIN usuario up
        ON pa.id_usuario = up.id_usuario
    INNER JOIN medico m
        ON c.id_doctor = m.id_doctor
    INNER JOIN usuario ud
        ON m.id_usuario = ud.id_usuario
    LEFT JOIN pagos p
        ON c.id_cita = p.id_cita
`;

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

const validarMonto = (monto) => {
    if (
        monto === undefined ||
        monto === null ||
        monto === ''
    ) {
        throw new Error('El monto del pago es obligatorio.');
    }

    const numero = Number(monto);

    if (!Number.isFinite(numero) || numero <= 0) {
        throw new Error('El monto del pago no es válido.');
    }

    return Math.round(numero * 100) / 100;
};

const validarMetodo = (metodo) => {
    const metodosPermitidos = [
        'Yape',
        'Plin',
        'Efectivo'
    ];

    if (!metodosPermitidos.includes(metodo)) {
        throw new Error('El método de pago seleccionado no es válido.');
    }

    return metodo;
};

const validarDatosPago = (monto, metodo, codigoOperacion) => {
    const montoValidado = validarMonto(monto);
    const metodoValidado = validarMetodo(metodo);

    const codigo = codigoOperacion
        ? String(codigoOperacion).trim()
        : null;

    if (
        ['Yape', 'Plin'].includes(metodoValidado) &&
        !codigo
    ) {
        throw new Error(
            'Debes ingresar el código de operación del pago.'
        );
    }

    return {
        monto: montoValidado,
        metodo: metodoValidado,
        codigoOperacion: codigo
    };
};

const obtenerEstadoInicial = (metodo) => {
    return metodo === 'Efectivo'
        ? 'Pendiente'
        : 'En_Revision';
};

const validarComprobante = (url) => {
    if (url === undefined || url === null || url === '') {
        return null;
    }

    const valor = String(url).trim();

    if (!valor) {
        return null;
    }

    if (valor.length > 255) {
        throw new Error(
            'La dirección del comprobante supera el tamaño permitido.'
        );
    }

    return valor;
};

// ============================================================
// LISTAR TODOS LOS PAGOS
// ============================================================

const listarPagos = async () => {
    const [rows] = await pool.query(`
        SELECT
            p.id_pago,
            p.id_cita,
            c.fecha,
            c.hora,
            p.monto,
            p.fecha_registro,
            p.fecha_pago,
            p.metodo_pago,
            p.estado_pago,
            p.codigo_operacion,
            p.comprobante_url,
            p.observacion,
            c.estado_cita,
            c.id_paciente,
            CONCAT(up.nombre, ' ', up.apellido) AS paciente,
            c.id_doctor,
            CONCAT(ud.nombre, ' ', ud.apellido) AS medico
        FROM pagos p
        INNER JOIN citas c
            ON p.id_cita = c.id_cita
        INNER JOIN paciente pa
            ON c.id_paciente = pa.id_paciente
        INNER JOIN usuario up
            ON pa.id_usuario = up.id_usuario
        INNER JOIN medico m
            ON c.id_doctor = m.id_doctor
        INNER JOIN usuario ud
            ON m.id_usuario = ud.id_usuario
        ORDER BY p.id_pago DESC
    `);

    return rows;
};

// ============================================================
// LISTAR PAGOS DEL PACIENTE
// Incluye citas confirmadas pendientes de pago.
// ============================================================

const listarPagosPorUsuario = async (idUsuario) => {
    const id = validarId(idUsuario, 'El ID del usuario');

    const [rows] = await pool.query(`
        ${SELECT_PAGOS}
        WHERE pa.id_usuario = ?
          AND (
              p.id_pago IS NOT NULL
              OR c.estado_cita = 'Confirmada'
          )
        ORDER BY
            CASE
                WHEN p.id_pago IS NULL THEN 0
                ELSE 1
            END,
            c.fecha DESC,
            c.hora DESC
    `, [id]);

    return rows;
};

// ============================================================
// OBTENER PAGO POR ID
// ============================================================

const obtenerPagoPorId = async (id) => {
    const idPago = validarId(id, 'El ID del pago');

    const [rows] = await pool.query(`
        SELECT
            p.id_pago,
            p.id_cita,
            c.fecha,
            c.hora,
            p.monto,
            p.fecha_registro,
            p.fecha_pago,
            p.metodo_pago,
            p.estado_pago,
            p.codigo_operacion,
            p.comprobante_url,
            p.observacion,
            c.estado_cita,
            c.id_paciente,
            CONCAT(up.nombre, ' ', up.apellido) AS paciente,
            c.id_doctor,
            CONCAT(ud.nombre, ' ', ud.apellido) AS medico
        FROM pagos p
        INNER JOIN citas c
            ON p.id_cita = c.id_cita
        INNER JOIN paciente pa
            ON c.id_paciente = pa.id_paciente
        INNER JOIN usuario up
            ON pa.id_usuario = up.id_usuario
        INNER JOIN medico m
            ON c.id_doctor = m.id_doctor
        INNER JOIN usuario ud
            ON m.id_usuario = ud.id_usuario
        WHERE p.id_pago = ?
        LIMIT 1
    `, [idPago]);

    return rows[0] || null;
};

// ============================================================
// REGISTRAR PAGO
// ============================================================

const registrarPago = async (
    idCita,
    monto,
    metodo,
    codigoOperacion,
    comprobanteUrl
) => {
    const id = validarId(idCita, 'El ID de la cita');

    const datosPago = validarDatosPago(
        monto,
        metodo,
        codigoOperacion
    );

    const comprobante = validarComprobante(comprobanteUrl);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [citas] = await connection.query(`
            SELECT
                id_cita,
                estado_cita,
                costo
            FROM citas
            WHERE id_cita = ?
            FOR UPDATE
        `, [id]);

        if (citas.length === 0) {
            throw new Error('La cita no existe.');
        }

        const cita = citas[0];

        if (cita.estado_cita !== 'Confirmada') {
            throw new Error(
                'Solo se puede registrar el pago de una cita confirmada.'
            );
        }

        const costoCita = Number(cita.costo);

        if (
            !Number.isFinite(costoCita) ||
            Math.round(costoCita * 100) !==
            Math.round(datosPago.monto * 100)
        ) {
            throw new Error(
                'El monto ingresado no coincide con el costo de la cita.'
            );
        }

        const [pagosExistentes] = await connection.query(`
            SELECT id_pago
            FROM pagos
            WHERE id_cita = ?
            LIMIT 1
            FOR UPDATE
        `, [id]);

        if (pagosExistentes.length > 0) {
            throw new Error(
                'Esta cita ya tiene un registro de pago. Si fue rechazado, utiliza la opción de reintentar.'
            );
        }

        const estadoInicial = obtenerEstadoInicial(
            datosPago.metodo
        );

        const [result] = await connection.query(`
            INSERT INTO pagos (
                id_cita,
                monto,
                fecha_registro,
                metodo_pago,
                estado_pago,
                codigo_operacion,
                comprobante_url
            )
            VALUES (?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?)
        `, [
            id,
            datosPago.monto,
            datosPago.metodo,
            estadoInicial,
            datosPago.codigoOperacion,
            comprobante
        ]);

        await connection.commit();

        return {
            id_pago: result.insertId,
            id_cita: id,
            estado_pago: estadoInicial,
            mensaje: datosPago.metodo === 'Efectivo'
                ? 'Pago registrado correctamente. Está pendiente de confirmación.'
                : 'Pago registrado correctamente. Está pendiente de revisión.'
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
// ACTUALIZAR PAGO
// No permite modificar pagos confirmados.
// ============================================================

const actualizarPago = async (id, datos) => {
    const idPago = validarId(id, 'El ID del pago');

    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del pago.');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [pagos] = await connection.query(`
            SELECT
                p.id_pago,
                p.id_cita,
                p.estado_pago,
                p.monto,
                p.metodo_pago,
                p.codigo_operacion,
                p.comprobante_url,
                p.observacion,
                c.costo,
                c.estado_cita
            FROM pagos p
            INNER JOIN citas c
                ON p.id_cita = c.id_cita
            WHERE p.id_pago = ?
            FOR UPDATE
        `, [idPago]);

        if (pagos.length === 0) {
            throw new Error('El pago no existe.');
        }

        const pago = pagos[0];

        if (pago.estado_pago === 'Pagado') {
            throw new Error(
                'No se puede modificar un pago que ya fue confirmado.'
            );
        }

        if (
            !['Pendiente', 'En_Revision', 'Rechazado'].includes(
                pago.estado_pago
            )
        ) {
            throw new Error(
                'El pago no se encuentra en un estado que permita modificarlo.'
            );
        }

        if (pago.estado_cita !== 'Confirmada') {
            throw new Error(
                'No se puede modificar el pago porque la cita ya no está confirmada.'
            );
        }

        const datosPago = validarDatosPago(
            datos.monto ?? pago.monto,
            datos.metodo_pago ?? pago.metodo_pago,
            datos.codigo_operacion ?? pago.codigo_operacion
        );

        if (
            Math.round(Number(pago.costo) * 100) !==
            Math.round(datosPago.monto * 100)
        ) {
            throw new Error(
                'El monto debe coincidir con el costo de la cita.'
            );
        }

        const comprobante = datos.comprobante_url !== undefined
            ? validarComprobante(datos.comprobante_url)
            : pago.comprobante_url;

        const observacion = datos.observacion !== undefined
            ? (datos.observacion
                ? String(datos.observacion).trim()
                : null)
            : pago.observacion;

        const [result] = await connection.query(`
            UPDATE pagos
            SET
                monto = ?,
                metodo_pago = ?,
                codigo_operacion = ?,
                comprobante_url = ?,
                observacion = ?
            WHERE id_pago = ?
        `, [
            datosPago.monto,
            datosPago.metodo,
            datosPago.codigoOperacion,
            comprobante,
            observacion,
            idPago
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
// ELIMINAR PAGO
// Se conserva la trazabilidad financiera.
// ============================================================

const eliminarPago = async (id) => {
    validarId(id, 'El ID del pago');

    throw new Error(
        'No se permite eliminar registros de pago. Utiliza la opción de rechazar cuando corresponda.'
    );
};

// ============================================================
// CONFIRMAR PAGO
// Actualiza el pago y la cita en una transacción.
// ============================================================

const confirmarPago = async (idPago, idUsuarioCambio) => {
    const id = validarId(idPago, 'El ID del pago');

    const idUsuario = idUsuarioCambio !== undefined &&
        idUsuarioCambio !== null
        ? validarId(idUsuarioCambio, 'El ID del usuario')
        : null;

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [pagos] = await connection.query(`
            SELECT
                id_pago,
                id_cita,
                estado_pago
            FROM pagos
            WHERE id_pago = ?
            FOR UPDATE
        `, [id]);

        if (pagos.length === 0) {
            throw new Error('El pago no existe.');
        }

        const pago = pagos[0];

        if (pago.estado_pago === 'Pagado') {
            throw new Error('Este pago ya fue confirmado.');
        }

        if (!['En_Revision', 'Pendiente'].includes(pago.estado_pago)) {
            throw new Error(
                'El pago no se encuentra en un estado que permita confirmarlo.'
            );
        }

        const [citas] = await connection.query(`
            SELECT
                id_cita,
                estado_cita
            FROM citas
            WHERE id_cita = ?
            FOR UPDATE
        `, [pago.id_cita]);

        if (citas.length === 0) {
            throw new Error('La cita asociada al pago no existe.');
        }

        const estadoAnterior = citas[0].estado_cita;

        if (estadoAnterior !== 'Confirmada') {
            throw new Error(
                'Solo se puede confirmar el pago de una cita confirmada.'
            );
        }

        await connection.query(`
            UPDATE pagos
            SET
                estado_pago = 'Pagado',
                fecha_pago = CURRENT_TIMESTAMP
            WHERE id_pago = ?
        `, [id]);

        await connection.query(`
            UPDATE citas
            SET
                estado_cita = 'Pagada',
                updated_at = CURRENT_TIMESTAMP
            WHERE id_cita = ?
        `, [pago.id_cita]);

        await connection.query(`
            INSERT INTO auditoria_citas (
                id_cita,
                estado_anterior,
                estado_nuevo,
                fecha_cambio,
                id_usuario_cambio
            )
            VALUES (?, ?, 'Pagada', CURRENT_TIMESTAMP, ?)
        `, [
            pago.id_cita,
            estadoAnterior,
            idUsuario
        ]);

        await connection.commit();

        return {
            id_pago: id,
            id_cita: pago.id_cita,
            estado_pago: 'Pagado',
            estado_cita: 'Pagada',
            mensaje: 'Pago confirmado correctamente.'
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
// RECHAZAR PAGO
// ============================================================

const rechazarPago = async (id, observacion) => {
    const idPago = validarId(id, 'El ID del pago');

    const detalle = observacion
        ? String(observacion).trim()
        : null;

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [pagos] = await connection.query(`
            SELECT
                id_pago,
                estado_pago
            FROM pagos
            WHERE id_pago = ?
            FOR UPDATE
        `, [idPago]);

        if (pagos.length === 0) {
            throw new Error('El pago no existe.');
        }

        const pago = pagos[0];

        if (pago.estado_pago === 'Pagado') {
            throw new Error(
                'No se puede rechazar un pago ya confirmado.'
            );
        }

        if (!['En_Revision', 'Pendiente'].includes(pago.estado_pago)) {
            throw new Error(
                'El pago no se encuentra en un estado que permita rechazarlo.'
            );
        }

        const [result] = await connection.query(`
            UPDATE pagos
            SET
                estado_pago = 'Rechazado',
                fecha_pago = NULL,
                observacion = ?
            WHERE id_pago = ?
        `, [
            detalle,
            idPago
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
// REINTENTAR PAGO RECHAZADO
// ============================================================

const reintentarPago = async (
    idCita,
    monto,
    metodo,
    codigoOperacion,
    comprobanteUrl
) => {
    const id = validarId(idCita, 'El ID de la cita');

    const datosPago = validarDatosPago(
        monto,
        metodo,
        codigoOperacion
    );

    const comprobante = validarComprobante(comprobanteUrl);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [citas] = await connection.query(`
            SELECT
                id_cita,
                estado_cita,
                costo
            FROM citas
            WHERE id_cita = ?
            FOR UPDATE
        `, [id]);

        if (citas.length === 0) {
            throw new Error('La cita no existe.');
        }

        const cita = citas[0];

        if (cita.estado_cita !== 'Confirmada') {
            throw new Error(
                'La cita ya no está disponible para realizar un pago.'
            );
        }

        if (
            Math.round(Number(cita.costo) * 100) !==
            Math.round(datosPago.monto * 100)
        ) {
            throw new Error(
                'El monto ingresado no coincide con el costo de la cita.'
            );
        }

        const [pagos] = await connection.query(`
            SELECT
                id_pago,
                estado_pago
            FROM pagos
            WHERE id_cita = ?
            LIMIT 1
            FOR UPDATE
        `, [id]);

        if (pagos.length === 0) {
            throw new Error(
                'No existe un pago anterior para esta cita.'
            );
        }

        const pago = pagos[0];

        if (pago.estado_pago !== 'Rechazado') {
            throw new Error(
                'Solo se puede reintentar un pago que haya sido rechazado.'
            );
        }

        const estadoNuevo = obtenerEstadoInicial(
            datosPago.metodo
        );

        await connection.query(`
            UPDATE pagos
            SET
                monto = ?,
                fecha_registro = CURRENT_TIMESTAMP,
                fecha_pago = NULL,
                metodo_pago = ?,
                estado_pago = ?,
                codigo_operacion = ?,
                comprobante_url = ?,
                observacion = NULL
            WHERE id_pago = ?
        `, [
            datosPago.monto,
            datosPago.metodo,
            estadoNuevo,
            datosPago.codigoOperacion,
            comprobante,
            pago.id_pago
        ]);

        await connection.commit();

        return {
            id_pago: pago.id_pago,
            id_cita: id,
            estado_pago: estadoNuevo,
            mensaje: 'El nuevo pago fue registrado correctamente.'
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
// EXPORTACIONES
// ============================================================

module.exports = {
    listarPagos,
    listarPagosPorUsuario,
    obtenerPagoPorId,
    registrarPago,
    actualizarPago,
    eliminarPago,
    confirmarPago,
    rechazarPago,
    reintentarPago
};
