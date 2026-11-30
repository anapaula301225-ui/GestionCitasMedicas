
 // =====================================================
// MIDDLEWARE PARA AUTORIZACIÓN POR ROLES
// =====================================================

// Normalizar roles para evitar problemas con mayúsculas,
// minúsculas y caracteres acentuados.
const normalizarRol = (rol) => {
    return String(rol || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
};

// =====================================================
// AUTORIZAR ROLES
// =====================================================

const autorizarRoles = (...rolesPermitidos) => {

    // Normalizar los roles permitidos una sola vez.
    const rolesNormalizados = rolesPermitidos.map(normalizarRol);

    return (req, res, next) => {

        // 1. Verificar que exista un usuario autenticado.
        if (!req.usuario || !req.usuario.id_usuario) {
            return res.status(401).json({
                estado: 'ERROR',
                mensaje: 'Debes iniciar sesión para continuar'
            });
        }

        // 2. Verificar que el usuario tenga un rol.
        if (!req.usuario.rol) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'El usuario no tiene un rol asignado'
            });
        }

        // 3. Normalizar el rol del usuario.
        const rolUsuario = normalizarRol(req.usuario.rol);

        // 4. Verificar si el rol está autorizado.
        if (!rolesNormalizados.includes(rolUsuario)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para realizar esta acción'
            });
        }

        // 5. Continuar con la ejecución.
        next();
    };
};

module.exports = {
    autorizarRoles,
    normalizarRol
};
