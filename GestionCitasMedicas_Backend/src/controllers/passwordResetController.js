
const bcrypt = require('bcrypt');

const {
    buscarUsuarioActivoPorCorreo,
    crearTokenReset,
    consumirTokenYCambiarPassword
} = require('../services/passwordResetService');

const {
    enviarCorreoReset
} = require('../services/correoService');

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_TOKEN = /^[a-f0-9]{64}$/i;

// ============================================================
// SOLICITAR RECUPERACIÓN DE CONTRASEÑA
// ============================================================

const olvidePassword = async (req, res) => {
    try {
        const correo = String(req.body?.correo || '')
            .trim()
            .toLowerCase();

        if (
            !REGEX_CORREO.test(correo) ||
            correo.length > 150
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'Ingresa un correo electrónico válido.'
            });
        }

        const usuario = await buscarUsuarioActivoPorCorreo(correo);

        if (usuario) {
            const token = await crearTokenReset(usuario.id_usuario);

            // Envío sin bloquear la respuesta HTTP.
            enviarCorreoReset({
                para: usuario.correo,
                nombre: usuario.nombre,
                token
            }).catch((error) => {
                console.error(
                    'Error enviando correo de recuperación:',
                    error.message
                );
            });
        }

        // No revelar si el correo existe.
        return res.status(200).json({
            estado: 'OK',
            mensaje:
                'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.'
        });

    } catch (error) {
        console.error(
            'Error en olvide-password:',
            error.message
        );

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo procesar la solicitud. Intenta más tarde.'
        });
    }
};

// ============================================================
// RESTABLECER CONTRASEÑA
// ============================================================

const restablecerPassword = async (req, res) => {
    try {
        const token = String(req.body?.token || '').trim();
        const password = req.body?.password;

        if (!REGEX_TOKEN.test(token)) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje:
                    'El enlace no es válido o ya expiró. Solicita uno nuevo.'
            });
        }

        if (
            typeof password !== 'string' ||
            password.length < 8 ||
            password.length > 72
        ) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje:
                    'La contraseña debe tener entre 8 y 72 caracteres.'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const cambiada = await consumirTokenYCambiarPassword(
            token,
            passwordHash
        );

        if (!cambiada) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje:
                    'El enlace no es válido o ya expiró. Solicita uno nuevo.'
            });
        }

        return res.status(200).json({
            estado: 'OK',
            mensaje:
                'Contraseña actualizada correctamente. Ya puedes iniciar sesión.'
        });

    } catch (error) {
        console.error(
            'Error en restablecer-password:',
            error.message
        );

        return res.status(500).json({
            estado: 'ERROR',
            mensaje:
                'No se pudo cambiar la contraseña. Intenta más tarde.'
        });
    }
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    olvidePassword,
    restablecerPassword
};
