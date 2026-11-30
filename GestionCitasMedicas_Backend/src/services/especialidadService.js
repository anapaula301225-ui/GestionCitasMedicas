
const pool = require('../config/database');

// ============================================================
// VALIDACIONES
// ============================================================

const validarId = (id) => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('El ID de la especialidad no es válido.');
    }

    return numero;
};

const validarDatosEspecialidad = (datos) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debes proporcionar los datos de la especialidad.');
    }

    const nombre = String(datos.nombre || '').trim();

    if (!nombre) {
        throw new Error('El nombre de la especialidad es obligatorio.');
    }

    if (nombre.length > 100) {
        throw new Error('El nombre no puede superar los 100 caracteres.');
    }

    const descripcion = datos.descripcion
        ? String(datos.descripcion).trim()
        : null;

    const estadosPermitidos = ['Activo', 'Inactivo'];
    const estado = datos.estado || 'Activo';

    if (!estadosPermitidos.includes(estado)) {
        throw new Error('El estado de la especialidad no es válido.');
    }

    return {
        nombre,
        descripcion,
        estado
    };
};

// ============================================================
// LISTAR ESPECIALIDADES
// ============================================================

const listarEspecialidades = async () => {
    const [rows] = await pool.query(`
        SELECT
            id_especialidad,
            nombre,
            descripcion,
            estado
        FROM Especialidad
        ORDER BY id_especialidad DESC
    `);

    return rows;
};

// ============================================================
// OBTENER ESPECIALIDAD POR ID
// ============================================================

const obtenerEspecialidadPorId = async (id) => {
    const idEspecialidad = validarId(id);

    const [rows] = await pool.query(`
        SELECT
            id_especialidad,
            nombre,
            descripcion,
            estado
        FROM Especialidad
        WHERE id_especialidad = ?
        LIMIT 1
    `, [idEspecialidad]);

    return rows[0] || null;
};

// ============================================================
// CREAR ESPECIALIDAD
// ============================================================

const crearEspecialidad = async (datos) => {
    const especialidad = validarDatosEspecialidad(datos);

    const [duplicados] = await pool.query(`
        SELECT id_especialidad
        FROM Especialidad
        WHERE LOWER(nombre) = LOWER(?)
        LIMIT 1
    `, [especialidad.nombre]);

    if (duplicados.length > 0) {
        throw new Error('Ya existe una especialidad con ese nombre.');
    }

    const [result] = await pool.query(`
        INSERT INTO Especialidad (
            nombre,
            descripcion,
            estado
        )
        VALUES (?, ?, ?)
    `, [
        especialidad.nombre,
        especialidad.descripcion,
        especialidad.estado
    ]);

    return {
        id_especialidad: result.insertId,
        ...especialidad,
        mensaje: 'Especialidad registrada correctamente.'
    };
};

// ============================================================
// ACTUALIZAR ESPECIALIDAD
// ============================================================

const actualizarEspecialidad = async (id, datos) => {
    const idEspecialidad = validarId(id);
    const especialidad = validarDatosEspecialidad(datos);

    const [existentes] = await pool.query(`
        SELECT id_especialidad
        FROM Especialidad
        WHERE id_especialidad = ?
        LIMIT 1
    `, [idEspecialidad]);

    if (existentes.length === 0) {
        throw new Error('La especialidad no existe.');
    }

    const [duplicados] = await pool.query(`
        SELECT id_especialidad
        FROM Especialidad
        WHERE LOWER(nombre) = LOWER(?)
          AND id_especialidad <> ?
        LIMIT 1
    `, [
        especialidad.nombre,
        idEspecialidad
    ]);

    if (duplicados.length > 0) {
        throw new Error('Ya existe otra especialidad con ese nombre.');
    }

    const [result] = await pool.query(`
        UPDATE Especialidad
        SET
            nombre = ?,
            descripcion = ?,
            estado = ?
        WHERE id_especialidad = ?
    `, [
        especialidad.nombre,
        especialidad.descripcion,
        especialidad.estado,
        idEspecialidad
    ]);

    return result;
};

// ============================================================
// ELIMINAR ESPECIALIDAD
// ============================================================

const eliminarEspecialidad = async (id) => {
    const idEspecialidad = validarId(id);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existentes] = await connection.query(`
            SELECT id_especialidad
            FROM Especialidad
            WHERE id_especialidad = ?
            FOR UPDATE
        `, [idEspecialidad]);

        if (existentes.length === 0) {
            throw new Error('La especialidad no existe.');
        }

        const [medicos] = await connection.query(`
            SELECT id_doctor
            FROM Medico
            WHERE id_especialidad = ?
            LIMIT 1
        `, [idEspecialidad]);

        if (medicos.length > 0) {
            throw new Error(
                'No se puede eliminar esta especialidad porque tiene médicos asociados. Puedes cambiar su estado a Inactivo.'
            );
        }

        const [result] = await connection.query(`
            DELETE FROM Especialidad
            WHERE id_especialidad = ?
        `, [idEspecialidad]);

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
    listarEspecialidades,
    obtenerEspecialidadPorId,
    crearEspecialidad,
    actualizarEspecialidad,
    eliminarEspecialidad
};
