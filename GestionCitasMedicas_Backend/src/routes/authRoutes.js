
const express = require('express');

const {
    registrar,
    login,
    perfil,
    actualizarPerfil
} = require('../controllers/authController');

const {
    olvidePassword,
    restablecerPassword
} = require('../controllers/passwordResetController');

const {
    verificarToken
} = require('../middlewares/authMiddleware');

const router = express.Router();

// ============================================================
// RUTAS PÚBLICAS
// ============================================================

router.post('/registro', registrar);
router.post('/login', login);
router.post('/olvide-password', olvidePassword);
router.post('/restablecer-password', restablecerPassword);

// ============================================================
// RUTAS PRIVADAS
// ============================================================

router.get('/perfil', verificarToken, perfil);
router.put('/perfil', verificarToken, actualizarPerfil);

module.exports = router;
