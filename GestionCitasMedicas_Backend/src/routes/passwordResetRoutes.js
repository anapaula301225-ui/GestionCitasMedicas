
const express = require('express');

const {
    olvidePassword,
    restablecerPassword
} = require('../controllers/passwordResetController');

const router = express.Router();

// Solicitar recuperación de contraseña.
router.post('/olvide-password', olvidePassword);

// Restablecer contraseña mediante token.
router.post('/restablecer-password', restablecerPassword);

module.exports = router;
