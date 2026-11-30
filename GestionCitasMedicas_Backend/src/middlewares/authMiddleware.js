
const jwt = require('jsonwebtoken');

// =====================================================
// MIDDLEWARE PARA VERIFICAR EL TOKEN JWT
// =====================================================

const verificarToken = (req, res, next) => {
    try {
        // 1. Verificar que exista el secreto JWT.
        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            console.error('ERROR: JWT_SECRET no está configurado.');

            return res.status(500).json({
                estado: 'ERROR',
                mensaje: 'Error de configuración del servidor'
            });
        }

        // 2. Obtener el encabezado de autorización.
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Token de autenticación requerido'
            });
        }

        // 3. Validar el formato Bearer.
        const partes = authHeader.trim().split(/\s+/);

        if (
            partes.length !== 2 ||
            partes[0].toLowerCase() !== 'bearer' ||
            !partes[1]
        ) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Formato de token inválido. Utiliza Bearer <token>'
            });
        }

        const token = partes[1];

        // 4. Verificar firma y expiración del token.
        const decoded = jwt.verify(token, jwtSecret);

        // 5. Comprobar que el contenido del token sea válido.
        if (
            !decoded ||
            typeof decoded !== 'object' ||
            !decoded.id_usuario ||
            !decoded.rol
        ) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'El token no contiene información de usuario válida'
            });
        }

        // 6. Guardar los datos del usuario autenticado.
        req.usuario = {
            ...decoded,
            id_usuario: Number(decoded.id_usuario)
        };

        // 7. Continuar con la ruta.
        next();

    } catch (error) {

        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'La sesión ha expirado. Inicia sesión nuevamente'
            });
        }

        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Token inválido o firma incorrecta'
            });
        }

        console.error('Error al verificar el token:', error);

        return res.status(500).json({
            estado: 'ERROR',
            mensaje: 'Error al verificar la autenticación'
        });
    }
};

module.exports = {
    verificarToken
};
