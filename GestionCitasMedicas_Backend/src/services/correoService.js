
require('dotenv').config();

const nodemailer = require('nodemailer');

let transporter = null;

// ============================================================
// CONFIGURACIÓN SMTP
// ============================================================

const smtpConfigurado = () => Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
);

const obtenerTransporter = () => {
    if (!smtpConfigurado()) {
        throw new Error('La configuración SMTP está incompleta.');
    }

    if (!transporter) {
        const puerto = Number(process.env.SMTP_PORT) || 465;

        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: puerto,
            secure: puerto === 465,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
    }

    return transporter;
};

// ============================================================
// ESCAPAR HTML
// ============================================================

const escaparHtml = (texto) =>
    String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

// ============================================================
// ENVIAR CORREO DE RECUPERACIÓN
// ============================================================

const enviarCorreoReset = async ({ para, nombre, token }) => {
    if (
        typeof para !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para.trim())
    ) {
        throw new Error('El destinatario del correo no es válido.');
    }

    if (
        typeof token !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(token)
    ) {
        throw new Error('El token de recuperación no es válido.');
    }

    const frontendUrl = (
        process.env.FRONTEND_URL ||
        'http://localhost:4200'
    ).trim().replace(/\/+$/, '');

    let urlValidada;

    try {
        urlValidada = new URL(frontendUrl);
    } catch (_) {
        throw new Error('FRONTEND_URL no contiene una URL válida.');
    }

    if (
        process.env.NODE_ENV === 'production' &&
        urlValidada.protocol !== 'https:'
    ) {
        throw new Error(
            'FRONTEND_URL debe utilizar HTTPS en producción.'
        );
    }

    const enlace =
        `${frontendUrl}/restablecer-password?token=${encodeURIComponent(token)}`;

    const nombreSeguro = escaparHtml(nombre || 'Usuario');

    // ========================================================
    // MODO DESARROLLO SIN SMTP
    // ========================================================

    if (!smtpConfigurado()) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('SMTP no configurado.');
        }

        console.log(
            '[DEV] SMTP no configurado. Enlace de restablecimiento:',
            enlace
        );

        return;
    }

    // ========================================================
    // ENVÍO DEL CORREO
    // ========================================================

    await obtenerTransporter().sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: para.trim(),

        subject: 'Restablece tu contraseña',

        text:
            `Hola ${nombre || 'Usuario'},\n\n` +
            'Recibimos una solicitud para restablecer tu contraseña.\n' +
            `Abre este enlace (vence en 30 minutos):\n${enlace}\n\n` +
            'Si no fuiste tú, ignora este mensaje.',

        html: `
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Restablecer contraseña</title>
            </head>
            <body style="margin:0;padding:30px;background:#f4f7fb;font-family:Arial,sans-serif;">
                <div style="max-width:520px;margin:auto;background:#ffffff;padding:35px;border-radius:12px;">
                    <h2 style="color:#2563eb;">Restablecer contraseña</h2>

                    <p>Hola ${nombreSeguro},</p>

                    <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta.</p>

                    <p style="text-align:center;margin:30px 0;">
                        <a
                            href="${enlace}"
                            style="background:#2563eb;color:#ffffff;padding:14px 25px;text-decoration:none;border-radius:8px;display:inline-block;font-weight:bold;"
                        >
                            Restablecer contraseña
                        </a>
                    </p>

                    <p>Este enlace vence en <strong>30 minutos</strong>.</p>

                    <p style="color:#64748b;font-size:13px;">
                        Si no solicitaste este cambio, puedes ignorar este mensaje.
                    </p>
                </div>
            </body>
            </html>
        `
    });
};

// ============================================================
// EXPORTACIONES
// ============================================================

module.exports = {
    enviarCorreoReset
};
