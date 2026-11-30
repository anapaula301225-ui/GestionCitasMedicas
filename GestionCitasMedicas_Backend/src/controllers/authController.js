
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const {
    registrarUsuario,
    obtenerUsuarioPorDni,
    obtenerUsuarioPorId,
    actualizarPerfilUsuario
} = require('../services/authService');

// ======================================================
// REGISTRAR USUARIO (PÚBLICO: SOLO PACIENTES)
// ======================================================

const registrar = async (req, res) => {
    try {
        const {
            dni,
            nombre,
            apellido,
            correo,
            password,
            telefono,
            fecha_nacimiento
        } = req.body ?? {};

        const error = (mensaje) =>
            res.status(400).json({
                estado: 'ERROR',
                mensaje
            });

        if (!dni || !nombre || !apellido || !correo || !password) {
            return error(
                'DNI, nombre, apellido, correo y contraseña son obligatorios'
            );
        }

        if (
            [dni, nombre, apellido, correo, password].some(
                valor => typeof valor !== 'string'
            )
        ) {
            return error('Los datos enviados no son válidos');
        }

        const dniLimpio = dni.trim();
        const nombreLimpio = nombre.trim();
        const apellidoLimpio = apellido.trim();
        const correoLimpio = correo.trim().toLowerCase();

        const telefonoLimpio = telefono
            ? String(telefono).trim()
            : null;

        if (!/^\d{8}$/.test(dniLimpio)) {
            return error('El DNI debe contener exactamente 8 dígitos');
        }

        if (
            nombreLimpio.length < 2 ||
            nombreLimpio.length > 100 ||
            apellidoLimpio.length < 2 ||
            apellidoLimpio.length > 100
        ) {
            return error(
                'El nombre y el apellido deben tener entre 2 y 100 caracteres'
            );
        }

        if (
            correoLimpio.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)
        ) {
            return error('Ingresa un correo electrónico válido');
        }

        if (password.length < 8 || password.length > 72) {
            return error(
                'La contraseña debe tener entre 8 y 72 caracteres'
            );
        }

        if (
            telefonoLimpio &&
            !/^[0-9+\s-]{6,15}$/.test(telefonoLimpio)
        ) {
            return error('El teléfono no es válido');
        }

        if (fecha_nacimiento) {
            if (
                typeof fecha_nacimiento !== 'string' ||
                !/^\d{4}-\d{2}-\d{2}$/.test(fecha_nacimiento)
            ) {
                return error('La fecha de nacimiento no es válida');
            }

            const fecha = new Date(`${fecha_nacimiento}T00:00:00`);
            const hoy = new Date().toISOString().slice(0, 10);

            if (
                Number.isNaN(fecha.getTime()) ||
                fecha.toISOString().slice(0, 10) !== fecha_nacimiento ||
                fecha_nacimiento > hoy
            ) {
                return error('La fecha de nacimiento no es válida');
            }
        }

        const password_hash = await bcrypt.hash(password, 10);

        const resultado = await registrarUsuario({
            dni: dniLimpio,
            nombre: nombreLimpio,
            apellido: apellidoLimpio,
            correo: correoLimpio,
            password_hash,
            telefono: telefonoLimpio,
            fecha_nacimiento: fecha_nacimiento || null
        });

        // Admite servicios que devuelven objeto o arreglo.
        const usuario = Array.isArray(resultado)
            ? resultado[0]
            : resultado;

        return res.status(201).json({
            estado: 'OK',
            mensaje: 'Usuario registrado correctamente',
            usuario
        });

    } catch (error) {
        console.error('Error al registrar usuario:', error.message);

        if (
            error.code === 'ER_DUP_ENTRY' ||
            /ya está registrado|duplicado/i.test(error.message)
        ) {
            return res.status(409).json({
                estado: 'ERROR',
                mensaje: 'El DNI o correo electrónico ya está registrado'
            });
        }

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo registrar el usuario'
        });
    }
};

// ======================================================
// INICIAR SESIÓN
// ======================================================

const login = async (req, res) => {
    try {
        const { dni, password } = req.body ?? {};

        if (
            typeof dni !== 'string' ||
            typeof password !== 'string' ||
            !dni.trim() ||
            !password
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'DNI y contraseña son obligatorios'
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET no está configurado.');
        }

        const usuarios = await obtenerUsuarioPorDni(dni.trim());

        if (!usuarios || usuarios.length === 0) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'DNI o contraseña incorrectos'
            });
        }

        const usuario = usuarios[0];

        const passwordValida = await bcrypt.compare(
            password,
            usuario.password_hash
        );

        if (!passwordValida) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'DNI o contraseña incorrectos'
            });
        }

        if (String(usuario.estado).toUpperCase() !== 'ACTIVO') {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Tu cuenta se encuentra inactiva. Contacta al administrador.'
            });
        }

        const token = jwt.sign(
            {
                id_usuario: usuario.id_usuario,
                dni: usuario.dni,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '8h'
            }
        );

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Inicio de sesión correcto',
            token,
            usuario: {
                id_usuario: usuario.id_usuario,
                dni: usuario.dni,
                nombre: usuario.nombre,
                apellido: usuario.apellido,
                correo: usuario.correo,
                telefono: usuario.telefono,
                fecha_nacimiento: usuario.fecha_nacimiento,
                rol: usuario.rol,
                estado: usuario.estado
            }
        });

    } catch (error) {
        console.error('Error en login:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error interno al iniciar sesión'
        });
    }
};

// ======================================================
// CONSULTAR PERFIL
// ======================================================

const perfil = async (req, res) => {
    try {
        const usuario = await obtenerUsuarioPorId(
            req.usuario.id_usuario
        );

        if (!usuario) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Usuario no encontrado'
            });
        }

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Perfil obtenido correctamente',
            usuario
        });

    } catch (error) {
        console.error('Error al obtener perfil:', error.message);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al obtener el perfil'
        });
    }
};

// ======================================================
// ACTUALIZAR PERFIL
// ======================================================

const actualizarPerfil = async (req, res) => {
    try {
        const id = req.usuario.id_usuario;

        const {
            dni,
            nombre,
            apellido,
            correo,
            telefono,
            fecha_nacimiento,
            password
        } = req.body ?? {};

        if (!dni || !nombre || !apellido) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'DNI, nombre y apellido son obligatorios'
            });
        }

        const dniLimpio = String(dni).trim();
        const nombreLimpio = String(nombre).trim();
        const apellidoLimpio = String(apellido).trim();

        const correoLimpio = correo
            ? String(correo).trim().toLowerCase()
            : null;

        const telefonoLimpio = telefono
            ? String(telefono).trim()
            : null;

        if (!/^\d{8}$/.test(dniLimpio)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El DNI debe contener exactamente 8 dígitos'
            });
        }

        if (
            nombreLimpio.length < 2 ||
            nombreLimpio.length > 100 ||
            apellidoLimpio.length < 2 ||
            apellidoLimpio.length > 100
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El nombre y apellido deben tener entre 2 y 100 caracteres'
            });
        }

        if (
            correoLimpio &&
            (
                correoLimpio.length > 150 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)
            )
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Ingresa un correo electrónico válido'
            });
        }

        if (
            telefonoLimpio &&
            !/^[0-9+\s-]{6,15}$/.test(telefonoLimpio)
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El teléfono no es válido'
            });
        }

        if (fecha_nacimiento) {
            if (
                typeof fecha_nacimiento !== 'string' ||
                !/^\d{4}-\d{2}-\d{2}$/.test(fecha_nacimiento)
            ) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'La fecha de nacimiento no es válida'
                });
            }

            const fecha = new Date(`${fecha_nacimiento}T00:00:00`);
            const hoy = new Date();

            hoy.setHours(0, 0, 0, 0);

            if (
                Number.isNaN(fecha.getTime()) ||
                fecha.toISOString().slice(0, 10) !== fecha_nacimiento ||
                fecha > hoy
            ) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'La fecha de nacimiento no puede ser futura'
                });
            }
        }

        let password_hash = null;

        if (password !== undefined && password !== null && password !== '') {
            if (
                typeof password !== 'string' ||
                password.length < 8 ||
                password.length > 72
            ) {
                return res.status(400).json({
                    estado: 'ERROR',
                    mensaje: 'La nueva contraseña debe tener entre 8 y 72 caracteres'
                });
            }

            password_hash = await bcrypt.hash(password, 10);
        }

        await actualizarPerfilUsuario(id, {
            dni: dniLimpio,
            nombre: nombreLimpio,
            apellido: apellidoLimpio,
            correo: correoLimpio,
            telefono: telefonoLimpio,
            fecha_nacimiento: fecha_nacimiento || null,
            password_hash
        });

        const usuarioActualizado = await obtenerUsuarioPorId(id);

        if (!usuarioActualizado) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No se encontró el usuario actualizado'
            });
        }

        return res.status(200).json({
            estado: 'OK',
            mensaje: 'Perfil actualizado correctamente',
            usuario: usuarioActualizado
        });

    } catch (error) {
        console.error('Error al actualizar perfil:', error.message);

        if (
            error.code === 'ER_DUP_ENTRY' ||
            /ya está registrado/i.test(error.message)
        ) {
            return res.status(409).json({
                estado: 'ERROR',
                mensaje: 'El DNI o correo electrónico ya está registrado'
            });
        }

        return res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message || 'No se pudo actualizar el perfil'
        });
    }
};

// ======================================================
// EXPORTACIONES
// ======================================================

module.exports = {
    registrar,
    login,
    perfil,
    actualizarPerfil
};
