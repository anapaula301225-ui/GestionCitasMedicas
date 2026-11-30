
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const pool = require('./src/config/database');

// ==========================================================
// RUTAS
// ==========================================================

const authRoutes = require('./src/routes/authRoutes');
const usuarioRoutes = require('./src/routes/usuarioRoutes');
const pacienteRoutes = require('./src/routes/pacienteRoutes');
const medicoRoutes = require('./src/routes/medicoRoutes');
const especialidadRoutes = require('./src/routes/especialidadRoutes');
const consultorioRoutes = require('./src/routes/consultorioRoutes');
const horarioRoutes = require('./src/routes/horarioRoutes');
const citaRoutes = require('./src/routes/citaRoutes');
const pagoRoutes = require('./src/routes/pagoRoutes');
const turnoRoutes = require('./src/routes/turnoRoutes');
const historialRoutes = require('./src/routes/historialRoutes');
const notificacionRoutes = require('./src/routes/notificacionRoutes');
const auditoriaRoutes = require('./src/routes/auditoriaRoutes');
const usuarioLogRoutes = require('./src/routes/usuarioLogRoutes');

const app = express();

// ==========================================================
// CONFIGURACIÓN GENERAL
// ==========================================================

app.set(
    'trust proxy',
    Number(process.env.TRUST_PROXY) || 0
);

app.disable('x-powered-by');

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: 'cross-origin'
        }
    })
);

// ==========================================================
// CORS
// ==========================================================

const origenesPermitidos = (
    process.env.CORS_ORIGIN || 'http://localhost:4200'
)
    .split(',')
    .map(origen => origen.trim())
    .filter(Boolean);

app.use(
    cors({
        origin(origin, callback) {
            if (
                !origin ||
                origenesPermitidos.includes(origin)
            ) {
                return callback(null, true);
            }

            return callback(
                new Error('Origen no permitido por CORS')
            );
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    })
);

app.use(express.json({ limit: '100kb' }));

// ==========================================================
// SALUD DEL SERVICIO
// ==========================================================

app.get('/', (req, res) => {
    res.json({
        mensaje: 'API de Gestión de Citas Médicas funcionando'
    });
});

app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.json({
            estado: 'OK',
            servidor: 'Backend funcionando',
            base_datos: 'MySQL conectada'
        });

    } catch (error) {
        console.error('Error de conexión:', error.message);

        res.status(503).json({
            estado: 'ERROR',
            mensaje: 'No se pudo conectar con la base de datos'
        });
    }
});

// ==========================================================
// LÍMITES DE INTENTOS
// ==========================================================

const crearLimitador = ({
    windowMs,
    limit,
    mensaje,
    ...extra
}) => rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        estado: 'ERROR',
        mensaje
    },
    ...extra
});

const QUINCE_MIN = 15 * 60 * 1000;
const UNA_HORA = 60 * 60 * 1000;

const limiteGeneral = crearLimitador({
    windowMs: QUINCE_MIN,
    limit: 600,
    mensaje: 'Demasiadas solicitudes. Intenta de nuevo en unos minutos.'
});

const limiteLogin = crearLimitador({
    windowMs: QUINCE_MIN,
    limit: 10,
    skipSuccessfulRequests: true,
    mensaje: 'Demasiados intentos de inicio de sesión. Espera 15 minutos.'
});

const limiteRegistro = crearLimitador({
    windowMs: UNA_HORA,
    limit: 10,
    mensaje: 'Demasiados registros desde esta conexión. Intenta más tarde.'
});

const limiteOlvide = crearLimitador({
    windowMs: QUINCE_MIN,
    limit: 5,
    mensaje: 'Demasiadas solicitudes de recuperación. Espera 15 minutos.'
});

const limiteRestablecer = crearLimitador({
    windowMs: QUINCE_MIN,
    limit: 10,
    mensaje: 'Demasiados intentos. Espera 15 minutos.'
});

// ==========================================================
// APLICAR LIMITADORES
// ==========================================================

app.use('/api', limiteGeneral);

app.use('/api/auth/login', limiteLogin);
app.use('/api/auth/registro', limiteRegistro);
app.use('/api/auth/olvide-password', limiteOlvide);
app.use('/api/auth/restablecer-password', limiteRestablecer);

// ==========================================================
// REGISTRO DE RUTAS
// ==========================================================

// Autenticación y recuperación de contraseña.
// Las rutas de recuperación ya están dentro de authRoutes.
app.use('/api/auth', authRoutes);

app.use('/api/usuarios', usuarioRoutes);
app.use('/api/pacientes', pacienteRoutes);
app.use('/api/medicos', medicoRoutes);
app.use('/api/especialidades', especialidadRoutes);
app.use('/api/consultorios', consultorioRoutes);
app.use('/api/horarios', horarioRoutes);
app.use('/api/citas', citaRoutes);
app.use('/api/pagos', pagoRoutes);
app.use('/api/turnos', turnoRoutes);
app.use('/api/historial', historialRoutes);
app.use('/api/notificaciones', notificacionRoutes);
app.use('/api/auditoria', auditoriaRoutes);
app.use('/api/logs', usuarioLogRoutes);

// ==========================================================
// RUTA NO ENCONTRADA
// ==========================================================

app.use('/api', (req, res) => {
    res.status(404).json({
        estado: 'ERROR',
        mensaje: 'Ruta no encontrada'
    });
});

// ==========================================================
// MANEJO GLOBAL DE ERRORES
// ==========================================================

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            estado: 'ERROR',
            mensaje: 'El cuerpo de la solicitud no es un JSON válido'
        });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({
            estado: 'ERROR',
            mensaje: 'La solicitud es demasiado grande'
        });
    }

    if (error.message === 'Origen no permitido por CORS') {
        return res.status(403).json({
            estado: 'ERROR',
            mensaje: 'Origen no permitido'
        });
    }

    console.error('Error no controlado:', error);

    res.status(500).json({
        estado: 'ERROR',
        mensaje: 'Error interno del servidor'
    });
});

// ==========================================================
// VALIDAR ENTORNO
// ==========================================================

const validarEntorno = () => {
    const requeridas = [
        'DB_HOST',
        'DB_PORT',
        'DB_USER',
        'DB_NAME',
        'JWT_SECRET'
    ];

    const faltantes = requeridas.filter(
        nombre => !process.env[nombre]
    );

    if (faltantes.length) {
        console.error(
            `Faltan variables de entorno: ${faltantes.join(', ')}`
        );

        process.exit(1);
    }

    if (
        process.env.NODE_ENV === 'production' &&
        process.env.JWT_SECRET.length < 32
    ) {
        console.error(
            'JWT_SECRET debe tener al menos 32 caracteres.'
        );

        process.exit(1);
    }
};

// ==========================================================
// ARRANQUE DEL SERVIDOR
// ==========================================================

if (require.main === module) {
    validarEntorno();

    const PORT = process.env.PORT || 3000;

    app.listen(PORT, () => {
        console.log(
            `Servidor ejecutándose en el puerto ${PORT}`
        );
    });
}

module.exports = app;
