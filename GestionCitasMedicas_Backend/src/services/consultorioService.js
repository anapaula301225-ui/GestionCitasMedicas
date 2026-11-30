
const pool = require('../config/database');

// ============================================================
// VALIDACIONES
// ============================================================

const validarId = (id) => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('El ID del consultorio no es válido.');
    }

    return numero;
};

const validarDatosConsultorio = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos del consultorio.');
    }

    const nombre_sala = String(datos.nombre_sala || '').trim();

    if (!nombre_sala) {
        throw new Error('El nombre de la sala es obligatorio.');
    }

    if (nombre_sala.length > 100) {
        throw new Error('El nombre de la sala no puede superar los 100 caracteres.');
    }

    const piso = datos.piso;

    if (
        piso === undefined ||
        piso === null ||
        String(piso).trim() === ''
    ) {
        throw new Error('El piso del consultorio es obligatorio.');
    }

    const estadosPermitidos = [
        'Disponible',
        'Mantenimiento',
        'Inactivo'
    ];

    const estado = datos.estado || 'Disponible';

    if (!estadosPermitidos.includes(estado)) {
        throw new Error('El estado del consultorio no es válido.');
    }

    return {
        nombre_sala,
        piso,
        referencia: datos.referencia
            ? String(datos.referencia).trim()
            : null,
        estado
    };
};

// ============================================================
// LISTAR CONSULTORIOS
// ============================================================

const listarConsultorios = async () => {
    const [rows] = await pool.query(`
        SELECT
            id_consultorio,
            nombre_sala,
            piso,
            referencia,
            estado
        FROM Consultorio
        ORDER BY id_consultorio DESC
    `);

    return rows;
};

// ============================================================
// OBTENER CONSULTORIO POR ID
// ============================================================

const obtenerConsultorioPorId = async (id) => {
    const idConsultorio = validarId(id);

    const [rows] = await pool.query(`
        SELECT
            id_consultorio,
            nombre_sala,
            piso,
            referencia,
            estado
        FROM Consultorio
        WHERE id_consultorio = ?
        LIMIT 1
    `, [idConsultorio]);

    return rows[0] || null;
};

// ============================================================
// CREAR CONSULTORIO
// ============================================================

const crearConsultorio = async (datos) => {
    const consultorio = validarDatosConsultorio(datos);

    const [duplicados] = await pool.query(`
        SELECT id_consultorio
        FROM Consultorio
        WHERE LOWER(nombre_sala) = LOWER(?)
        LIMIT 1
    `, [consultorio.nombre_sala]);

    if (duplicados.length > 0) {
        throw new Error('Ya existe un consultorio con ese nombre.');
    }

    const [result] = await pool.query(`
        INSERT INTO Consultorio (
            nombre_sala,
            piso,
            referencia,
            estado
        )
        VALUES (?, ?, ?, ?)
    `, [
        consultorio.nombre_sala,
        consultorio.piso,
        consultorio.referencia,
        consultorio.estado
    ]);

    return {
        id_consultorio: result.insertId,
        ...consultorio,
        mensaje: 'Consultorio registrado correctamente.'
    };
};

// ============================================================
// ACTUALIZAR CONSULTORIO
// ============================================================

const actualizarConsultorio = async (id, datos) => {
    const idConsultorio = validarId(id);
    const consultorio = validarDatosConsultorio(datos);

    const [existentes] = await pool.query(`
        SELECT id_consultorio
        FROM Consultorio
        WHERE id_consultorio = ?
        LIMIT 1
    `, [idConsultorio]);

    if (existentes.length === 0) {
        throw new Error('El consultorio no existe.');
    }

    const [duplicados] = await pool.query(`
        SELECT id_consultorio
        FROM Consultorio
        WHERE LOWER(nombre_sala) = LOWER(?)
          AND id_consultorio <> ?
        LIMIT 1
    `, [
        consultorio.nombre_sala,
        idConsultorio
    ]);

    if (duplicados.length > 0) {
        throw new Error('Ya existe otro consultorio con ese nombre.');
    }

    const [result] = await pool.query(`
        UPDATE Consultorio
        SET
            nombre_sala = ?,
            piso = ?,
            referencia = ?,
            estado = ?
        WHERE id_consultorio = ?
    `, [
        consultorio.nombre_sala,
        consultorio.piso,
        consultorio.referencia,
        consultorio.estado,
        idConsultorio
    ]);

    return result;
};

// ============================================================
// ELIMINAR CONSULTORIO
// ============================================================

const eliminarConsultorio = async (id) => {
    const idConsultorio = validarId(id);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existentes] = await connection.query(`
            SELECT id_consultorio
            FROM Consultorio
            WHERE id_consultorio = ?
            FOR UPDATE
        `, [idConsultorio]);

        if (existentes.length === 0) {
            throw new Error('El consultorio no existe.');
        }

        const [citas] = await connection.query(`
            SELECT id_cita
            FROM Citas
            WHERE id_consultorio = ?
            LIMIT 1
        `, [idConsultorio]);

        if (citas.length > 0) {
            throw new Error(
                'No se puede eliminar un consultorio que tiene citas registradas. Puedes cambiar su estado a Inactivo.'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Consultorio
            WHERE id_consultorio = ?
        `, [idConsultorio]);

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
// EXPORTACIONES
// ============================================================

module.exports = {
    listarConsultorios,
    obtenerConsultorioPorId,
    crearConsultorio,
    actualizarConsultorio,
    eliminarConsultorio
};
