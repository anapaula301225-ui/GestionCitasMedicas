
const pool = require('../config/database');

// ======================================================
// VALIDACIONES
// ======================================================

const validarId = (id) => {
    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('El ID del usuario no es válido');
    }

    return numero;
};

const validarDatosUsuario = (datos, esActualizacion = false) => {
    if (!datos || typeof datos !== 'object') {
        throw new Error('Debe proporcionar los datos del usuario');
    }

    if (
        datos.nombre === undefined ||
        !String(datos.nombre).trim()
    ) {
        throw new Error('El nombre es obligatorio');
    }

    if (
        datos.apellido === undefined ||
        !String(datos.apellido).trim()
    ) {
        throw new Error('El apellido es obligatorio');
    }

    if (!esActualizacion) {
        if (!datos.dni || !String(datos.dni).trim()) {
            throw new Error('El DNI es obligatorio');
        }

        if (!datos.password_hash || !String(datos.password_hash).trim()) {
            throw new Error('La contraseña es obligatoria');
        }

        const rolesPermitidos = ['admin', 'doctor', 'paciente'];
        const rol = String(datos.rol || '').trim().toLowerCase();

        if (!rolesPermitidos.includes(rol)) {
            throw new Error('El rol indicado no es válido');
        }

        if (rol === 'doctor') {
            if (!datos.id_especialidad) {
                throw new Error('Debe seleccionar una especialidad para el médico');
            }

            if (
                datos.experiencia_anios === undefined ||
                datos.experiencia_anios === null ||
                datos.experiencia_anios === ''
            ) {
                throw new Error('Debe indicar los años de experiencia');
            }

            const experiencia = Number(datos.experiencia_anios);

            if (!Number.isInteger(experiencia) || experiencia < 0) {
                throw new Error('Los años de experiencia no son válidos');
            }
        }
    }
};

// ======================================================
// UTILIDADES
// ======================================================

const SELECT_USUARIOS = `
    SELECT
        id_usuario,
        dni,
        nombre,
        apellido,
        correo,
        telefono,
        fecha_nacimiento,
        rol,
        estado,
        created_at,
        updated_at
    FROM usuario
`;

const obtenerResultadoProcedimiento = (resultados) => {
    if (!Array.isArray(resultados)) {
        return null;
    }

    // Primer conjunto de resultados del CALL.
    const primerResultado = resultados[0];

    if (Array.isArray(primerResultado)) {
        return primerResultado[0] || null;
    }

    return null;
};

const ocultarPassword = (usuario) => {
    if (!usuario) {
        return usuario;
    }

    const { password_hash, ...datosUsuario } = usuario;
    return datosUsuario;
};

// ======================================================
// LISTAR USUARIOS
// ======================================================

const listarUsuarios = async () => {
    const [usuarios] = await pool.query(`
        ${SELECT_USUARIOS}
        ORDER BY id_usuario DESC
    `);

    return usuarios;
};

// ======================================================
// OBTENER USUARIO POR ID
// ======================================================

const obtenerUsuarioPorId = async (id) => {
    const idUsuario = validarId(id);

    const [usuarios] = await pool.query(`
        ${SELECT_USUARIOS}
        WHERE id_usuario = ?
        LIMIT 1
    `, [idUsuario]);

    return usuarios[0] || null;
};

// ======================================================
// REGISTRAR USUARIO
// PROCEDIMIENTO: sp_RegistrarUsuario
// 12 parámetros
// ======================================================

const crearUsuario = async (datos) => {
    validarDatosUsuario(datos);

    const rol = String(datos.rol).trim().toLowerCase();

    const idEspecialidad = rol === 'doctor'
        ? Number(datos.id_especialidad)
        : null;

    const colegiatura = rol === 'doctor'
        ? (datos.colegiatura || null)
        : null;

    const experiencia = rol === 'doctor'
        ? Number(datos.experiencia_anios)
        : null;

    const descripcionProfesional = rol === 'doctor'
        ? (datos.descripcion_profesional || null)
        : null;

    const parametros = [
        String(datos.dni).trim(),
        String(datos.nombre).trim(),
        String(datos.apellido).trim(),
        datos.correo || null,
        datos.password_hash,
        rol,
        datos.telefono || null,
        datos.fecha_nacimiento || null,
        idEspecialidad,
        colegiatura,
        experiencia,
        descripcionProfesional
    ];

    const [resultados] = await pool.query(
        'CALL sp_RegistrarUsuario(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        parametros
    );

    const usuario = obtenerResultadoProcedimiento(resultados);

    if (!usuario) {
        throw new Error('El usuario se registró, pero no se pudo recuperar su información');
    }

    return ocultarPassword(usuario);
};

// ======================================================
// ACTUALIZAR USUARIO
// PROCEDIMIENTO: sp_ActualizarUsuario
// 6 parámetros
// ======================================================

const actualizarUsuario = async (id, datos) => {
    const idUsuario = validarId(id);

    validarDatosUsuario(datos, true);

    const parametros = [
        idUsuario,
        String(datos.nombre).trim(),
        String(datos.apellido).trim(),
        datos.correo || null,
        datos.telefono || null,
        datos.fecha_nacimiento || null
    ];

    const [resultados] = await pool.query(
        'CALL sp_ActualizarUsuario(?, ?, ?, ?, ?, ?)',
        parametros
    );

    const usuario = obtenerResultadoProcedimiento(resultados);

    if (!usuario) {
        throw new Error('No se pudo recuperar el usuario actualizado');
    }

    return ocultarPassword(usuario);
};

// ======================================================
// CAMBIAR ESTADO DE USUARIO
// PROCEDIMIENTO: sp_CambiarEstadoUsuario
// 3 parámetros
// ======================================================

const cambiarEstadoUsuario = async (id, estado, idResponsable) => {
    const idUsuario = validarId(id);
    const idUsuarioResponsable = validarId(idResponsable);

    const estadosPermitidos = [
        'Activo',
        'Inactivo',
        'Bloqueado'
    ];

    if (!estadosPermitidos.includes(estado)) {
        throw new Error('El estado de usuario no es válido');
    }

    const [resultados] = await pool.query(
        'CALL sp_CambiarEstadoUsuario(?, ?, ?)',
        [
            idUsuario,
            estado,
            idUsuarioResponsable
        ]
    );

    const resultado = obtenerResultadoProcedimiento(resultados);

    if (!resultado) {
        throw new Error('No se pudo recuperar el estado actualizado');
    }

    return resultado;
};

// ======================================================
// ELIMINAR USUARIO
// Se conserva la protección de perfiles relacionados.
// No existe sp_EliminarUsuario.
// ======================================================

const eliminarUsuario = async (id) => {
    const idUsuario = validarId(id);

    const conexion = await pool.getConnection();

    try {
        await conexion.beginTransaction();

        const [usuarios] = await conexion.query(
            'SELECT id_usuario FROM usuario WHERE id_usuario = ? FOR UPDATE',
            [idUsuario]
        );

        if (usuarios.length === 0) {
            throw new Error('El usuario no existe');
        }

        const [pacientes] = await conexion.query(
            'SELECT id_paciente FROM paciente WHERE id_usuario = ? LIMIT 1',
            [idUsuario]
        );

        const [medicos] = await conexion.query(
            'SELECT id_doctor FROM medico WHERE id_usuario = ? LIMIT 1',
            [idUsuario]
        );

        if (pacientes.length > 0 || medicos.length > 0) {
            throw new Error(
                'No se puede eliminar este usuario porque tiene un perfil de paciente o médico asociado'
            );
        }

        await conexion.query(
            'DELETE FROM usuario WHERE id_usuario = ?',
            [idUsuario]
        );

        await conexion.commit();

        return {
            id_usuario: idUsuario,
            mensaje: 'Usuario eliminado correctamente'
        };

    } catch (error) {
        await conexion.rollback();
        throw error;

    } finally {
        conexion.release();
    }
};

// ======================================================
// EXPORTACIONES
// ======================================================

module.exports = {
    listarUsuarios,
    obtenerUsuarioPorId,
    crearUsuario,
    actualizarUsuario,
    cambiarEstadoUsuario,
    eliminarUsuario
};
