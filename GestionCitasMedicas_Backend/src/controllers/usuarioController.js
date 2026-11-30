
const bcrypt = require('bcrypt');

const {
    listarUsuarios,
    obtenerUsuarioPorId,
    crearUsuario,
    actualizarUsuario,
    cambiarEstadoUsuario,
    eliminarUsuario
} = require('../services/usuarioService');

// ======================================================
// LISTAR USUARIOS
// ======================================================

const obtenerTodos = async (req, res) => {
    try {
        const usuarios = await listarUsuarios();

        return res.status(200).json({
            estado: 'OK',
            cantidad: usuarios.length,
            usuarios
        });

    } catch (error) {
        console.error('Error al listar usuarios:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener los usuarios'
        });
    }
};

// ======================================================
// OBTENER USUARIO POR ID
// ======================================================

const obtenerPorId = async (req, res) => {
    try {
        const { id } = req.params;

        const usuario = await obtenerUsuarioPorId(id);

        if (!usuario) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Usuario no encontrado'
            });
        }

        return res.status(200).json({
            estado: 'OK',
            usuario
        });

    } catch (error) {
        console.error('Error al obtener usuario:', error.message);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};

// ======================================================
// REGISTRAR USUARIO
// PROCEDIMIENTO: sp_RegistrarUsuario
// ======================================================

const registrar = async (req, res) => {
    try {
        const {
            dni,
            nombre,
            apellido,
            correo,
            password,
            rol,
            telefono,
            fecha_nacimiento,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional
        } = req.body;

        // Validaciones básicas
        if (!dni || !nombre || !apellido || !password || !rol) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'DNI, nombre, apellido, contraseña y rol son obligatorios'
            });
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'La contraseña debe tener al menos 6 caracteres'
            });
        }

        const rolNormalizado = String(rol).trim().toLowerCase();

        if (!['admin', 'doctor', 'paciente'].includes(rolNormalizado)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El rol indicado no es válido'
            });
        }

        // Validaciones adicionales para médicos
        if (rolNormalizado === 'doctor') {
            if (!id_especialidad) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'Debe seleccionar una especialidad para el médico'
                });
            }

            if (
                experiencia_anios === undefined ||
                experiencia_anios === null ||
                experiencia_anios === ''
            ) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'Debe indicar los años de experiencia'
                });
            }
        }

        // Encriptar contraseña
        const password_hash = await bcrypt.hash(password, 10);

        // Registrar mediante procedimiento almacenado
        const usuario = await crearUsuario({
            dni,
            nombre,
            apellido,
            correo,
            password_hash,
            rol: rolNormalizado,
            telefono,
            fecha_nacimiento,
            id_especialidad,
            colegiatura,
            experiencia_anios,
            descripcion_profesional
        });

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Usuario creado correctamente',
            usuario
        });

    } catch (error) {
        console.error('Error al crear usuario:', error.message);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo registrar el usuario'
        });
    }
};

// ======================================================
// ACTUALIZAR USUARIO
// PROCEDIMIENTO: sp_ActualizarUsuario
// ======================================================

const actualizar = async (req, res) => {
    try {
        const { id } = req.params;

        const usuarioExistente = await obtenerUsuarioPorId(id);

        if (!usuarioExistente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Usuario no encontrado'
            });
        }

        const {
            nombre,
            apellido,
            correo,
            telefono,
            fecha_nacimiento
        } = req.body;

        if (!nombre || !apellido) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Nombre y apellido son obligatorios'
            });
        }

        const usuarioActualizado = await actualizarUsuario(id, {
            nombre,
            apellido,
            correo,
            telefono,
            fecha_nacimiento
        });

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Usuario actualizado correctamente',
            usuario: usuarioActualizado
        });

    } catch (error) {
        console.error('Error al actualizar usuario:', error.message);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo actualizar el usuario'
        });
    }
};

// ======================================================
// CAMBIAR ESTADO DE USUARIO
// PROCEDIMIENTO: sp_CambiarEstadoUsuario
// ======================================================

const cambiarEstado = async (req, res) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        if (!estado) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Debe indicar el nuevo estado del usuario'
            });
        }

        // El responsable se obtiene de la sesión autenticada.
        const idResponsable = req.usuario?.id_usuario;

        if (!idResponsable) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'No se pudo identificar al administrador responsable'
            });
        }

        const usuarioExistente = await obtenerUsuarioPorId(id);

        if (!usuarioExistente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Usuario no encontrado'
            });
        }

        const resultado = await cambiarEstadoUsuario(
            id,
            estado,
            idResponsable
        );

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Estado del usuario actualizado correctamente',
            usuario: resultado
        });

    } catch (error) {
        console.error('Error al cambiar estado del usuario:', error.message);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo cambiar el estado del usuario'
        });
    }
};

// ======================================================
// ELIMINAR USUARIO
// ======================================================

const eliminar = async (req, res) => {
    try {
        const { id } = req.params;

        const usuarioExistente = await obtenerUsuarioPorId(id);

        if (!usuarioExistente) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Usuario no encontrado'
            });
        }

        const resultado = await eliminarUsuario(id);

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Usuario eliminado correctamente',
            resultado
        });

    } catch (error) {
        console.error('Error al eliminar usuario:', error.message);

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo eliminar el usuario'
        });
    }
};

// ======================================================
// EXPORTACIONES
// ======================================================

module.exports = {
    obtenerTodos,
    obtenerPorId,
    registrar,
    actualizar,
    cambiarEstado,
    eliminar
};
