
const pool = require('../config/database');

// ============================================================
// ESTADOS
// ============================================================

const ESTADOS_CITA = [
    'Pendiente',
    'Confirmada',
    'Pagada',
    'Atendida',
    'Cancelada',
    'No_Asistio'
];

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

const validarFecha = (fecha) => {
    if (
        typeof fecha !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ) {
        throw new Error('La fecha debe tener formato YYYY-MM-DD.');
    }

    const comprobacion = new Date(`${fecha}T00:00:00`);

    if (
        Number.isNaN(comprobacion.getTime()) ||
        comprobacion.toISOString().slice(0, 10) !== fecha
    ) {
        throw new Error('La fecha de la cita no es válida.');
    }

    return fecha;
};

const validarHora = (hora) => {
    if (
        typeof hora !== 'string' ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(hora)
    ) {
        throw new Error('La hora de la cita no es válida.');
    }

    return hora;
};

const validarDatosCita = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Los datos de la cita son obligatorios.');
    }

    const paciente = validarId(datos.id_paciente, 'El paciente');
    const doctor = validarId(datos.id_doctor, 'El médico');
    const consultorio = validarId(datos.id_consultorio, 'El consultorio');

    const fecha = validarFecha(datos.fecha);
    const hora = validarHora(datos.hora);

    const costo = Number(datos.costo);

    if (!Number.isFinite(costo) || costo <= 0) {
        throw new Error('El costo de la cita debe ser mayor que cero.');
    }

    return {
        id_paciente: paciente,
        id_doctor: doctor,
        id_consultorio: consultorio,
        fecha,
        hora,
        motivo_consulta:
            typeof datos.motivo_consulta === 'string'
                ? datos.motivo_consulta.trim() || null
                : null,
        costo
    };
};

const validarUsuarioResponsable = (idUsuario) => {
    return validarId(idUsuario, 'El ID del usuario responsable');
};

// ============================================================
// CONSULTA BASE
// ============================================================

const SELECT_CITAS = `
    SELECT
        c.id_cita,
        c.id_paciente,
        CONCAT(up.nombre, ' ', up.apellido) AS paciente,
        up.dni AS dni_paciente,
        c.id_doctor,
        CONCAT(ud.nombre, ' ', ud.apellido) AS medico,
        ud.dni AS dni_medico,
        c.id_consultorio,
        co.nombre_sala,
        c.fecha,
        c.hora,
        c.motivo_consulta,
        c.costo,
        c.estado_cita,
        c.created_at,
        c.updated_at
    FROM citas c
    INNER JOIN paciente p
        ON c.id_paciente = p.id_paciente
    INNER JOIN usuario up
        ON p.id_usuario = up.id_usuario
    INNER JOIN medico m
        ON c.id_doctor = m.id_doctor
    INNER JOIN usuario ud
        ON m.id_usuario = ud.id_usuario
    INNER JOIN consultorio co
        ON c.id_consultorio = co.id_consultorio
`;

// ============================================================
// LISTAR CITAS
// ============================================================

const listarCitas = async () => {
    const [rows] = await pool.query(`
        ${SELECT_CITAS}
        ORDER BY c.fecha DESC, c.hora DESC
    `);

    return rows;
};

// ============================================================
// OBTENER CITA POR ID
// ============================================================

const obtenerCitaPorId = async (id) => {
    const idCita = validarId(id, 'El ID de la cita');

    const [rows] = await pool.query(`
        ${SELECT_CITAS}
        WHERE c.id_cita = ?
        LIMIT 1
    `, [idCita]);

    return rows[0] || null;
};

// ============================================================
// OBTENER PACIENTE POR USUARIO
// ============================================================

const obtenerIdPacientePorUsuario = async (idUsuario) => {
    const id = validarId(idUsuario, 'El ID del usuario');

    const [rows] = await pool.query(`
        SELECT id_paciente
        FROM paciente
        WHERE id_usuario = ?
        LIMIT 1
    `, [id]);

    return rows[0]?.id_paciente || null;
};

// ============================================================
// OBTENER MÉDICO POR USUARIO
// ============================================================

const obtenerIdMedicoPorUsuario = async (idUsuario) => {
    const id = validarId(idUsuario, 'El ID del usuario');

    const [rows] = await pool.query(`
        SELECT id_doctor
        FROM medico
        WHERE id_usuario = ?
        LIMIT 1
    `, [id]);

    return rows[0]?.id_doctor || null;
};

// ============================================================
// RESERVAR CITA
// PROCEDIMIENTO: sp_ReservarCita
// ============================================================

const reservarCita = async (datos) => {
    const cita = validarDatosCita(datos);

    const [resultado] = await pool.query(
        'CALL sp_ReservarCita(?, ?, ?, ?, ?, ?, ?)',
        [
            cita.id_paciente,
            cita.id_doctor,
            cita.id_consultorio,
            cita.fecha,
            cita.hora,
            cita.motivo_consulta,
            cita.costo
        ]
    );

    return resultado[0]?.[0] || resultado[0] || null;
};

// ============================================================
// REPROGRAMAR CITA
// PROCEDIMIENTO: sp_ReprogramarCita
// ============================================================

const actualizarCita = async (id, datos) => {
    const idCita = validarId(id, 'El ID de la cita');
    const citaNueva = validarDatosCita(datos);

    const [actuales] = await pool.query(`
        SELECT
            id_cita,
            id_paciente,
            id_doctor,
            id_consultorio,
            fecha,
            hora,
            motivo_consulta,
            costo,
            estado_cita
        FROM citas
        WHERE id_cita = ?
        LIMIT 1
    `, [idCita]);

    if (!actuales.length) {
        throw new Error('La cita no existe.');
    }

    const actual = actuales[0];

    if (
        Number(actual.id_paciente) !== citaNueva.id_paciente ||
        Number(actual.id_doctor) !== citaNueva.id_doctor ||
        Number(actual.id_consultorio) !== citaNueva.id_consultorio ||
        String(actual.motivo_consulta || '') !==
            String(citaNueva.motivo_consulta || '') ||
        Number(actual.costo) !== citaNueva.costo
    ) {
        throw new Error(
            'Solo se permite reprogramar la fecha y la hora. ' +
            'No se puede modificar el paciente, médico, consultorio, motivo o costo mediante esta operación.'
        );
    }

    const fechaActual = String(actual.fecha).slice(0, 10);
    const horaActual = String(actual.hora).slice(0, 8);
    const horaNueva = citaNueva.hora.length === 5
        ? `${citaNueva.hora}:00`
        : citaNueva.hora;

    if (
        fechaActual === citaNueva.fecha &&
        horaActual === horaNueva
    ) {
        throw new Error('No se detectaron cambios en la fecha ni en la hora.');
    }

    const [resultado] = await pool.query(
        'CALL sp_ReprogramarCita(?, ?, ?)',
        [
            idCita,
            citaNueva.fecha,
            citaNueva.hora
        ]
    );

    return resultado[0]?.[0] || resultado[0] || null;
};

// ============================================================
// ELIMINAR CITA
// No existe sp_EliminarCita.
// ============================================================

const eliminarCita = async (id) => {
    validarId(id, 'El ID de la cita');

    throw new Error(
        'No se permite eliminar físicamente una cita. ' +
        'Utiliza la opción de cancelar para conservar su historial y auditoría.'
    );
};

// ============================================================
// CANCELAR CITA
// PROCEDIMIENTO: sp_CancelarCita
// ============================================================

const cancelarCita = async (idCita, idUsuarioCambio) => {
    const id = validarId(idCita, 'El ID de la cita');
    const idUsuario = validarUsuarioResponsable(idUsuarioCambio);

    const [resultado] = await pool.query(
        'CALL sp_CancelarCita(?, ?)',
        [id, idUsuario]
    );

    return resultado[0]?.[0] || resultado[0] || null;
};

// ============================================================
// CAMBIAR ESTADO
// PROCEDIMIENTOS: sp_ConfirmarCita / sp_CancelarCita
// ============================================================

const cambiarEstadoCita = async (
    idCita,
    estado,
    idUsuarioCambio
) => {
    const id = validarId(idCita, 'El ID de la cita');
    const idUsuario = validarUsuarioResponsable(idUsuarioCambio);

    if (!ESTADOS_CITA.includes(estado)) {
        throw new Error('El estado de la cita no es válido.');
    }

    if (estado === 'Confirmada') {
        const [resultado] = await pool.query(
            'CALL sp_ConfirmarCita(?, ?)',
            [id, idUsuario]
        );

        return resultado[0]?.[0] || resultado[0] || null;
    }

    if (estado === 'Cancelada') {
        return cancelarCita(id, idUsuario);
    }

    if (estado === 'Atendida') {
        throw new Error(
            'Para marcar una cita como atendida debes registrar primero la atención médica desde el módulo de turnos.'
        );
    }

    if (estado === 'Pagada') {
        throw new Error(
            'El estado Pagada debe actualizarse mediante el módulo de pagos.'
        );
    }

    if (estado === 'No_Asistio') {
        throw new Error(
            'La inasistencia debe gestionarse desde el módulo de turnos.'
        );
    }

    throw new Error(
        `No existe una operación habilitada para cambiar la cita al estado ${estado}.`
    );
};

// ============================================================
// LISTAR CITAS POR PACIENTE
// ============================================================

const listarCitasPorPaciente = async (idPaciente) => {
    const id = validarId(idPaciente, 'El ID del paciente');

    const [rows] = await pool.query(`
        ${SELECT_CITAS}
        WHERE c.id_paciente = ?
        ORDER BY c.fecha DESC, c.hora DESC
    `, [id]);

    return rows;
};

// ============================================================
// LISTAR CITAS POR MÉDICO
// Recibe el ID del usuario asociado al médico.
// ============================================================

const listarCitasPorDoctorUsuario = async (idUsuario) => {
    const id = validarId(idUsuario, 'El ID del usuario');

    const [rows] = await pool.query(`
        ${SELECT_CITAS}
        WHERE m.id_usuario = ?
        ORDER BY c.fecha ASC, c.hora ASC
    `, [id]);

    return rows;
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    listarCitas,
    obtenerCitaPorId,
    reservarCita,
    actualizarCita,
    eliminarCita,
    cancelarCita,
    cambiarEstadoCita,
    listarCitasPorPaciente,
    listarCitasPorDoctorUsuario,
    obtenerIdPacientePorUsuario,
    obtenerIdMedicoPorUsuario
};
