
const jwt = require('jsonwebtoken');
const { verificarToken } = require('../middlewares/authMiddleware');

describe('Pruebas unitarias - Autenticación JWT', () => {
  let req, res, next;
  const secretoOriginal = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = 'clave-segura-para-pruebas-unitarias';
  });

  afterAll(() => {
    if (secretoOriginal === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretoOriginal;
    }
  });

  beforeEach(() => {
    req = { headers: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    next = jest.fn();
  });

  test('1. Rechazar acceso sin token', () => {
    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('2. Rechazar formato incorrecto', () => {
    req.headers.authorization = 'Token abc123';

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('3. Rechazar token inválido', () => {
    req.headers.authorization = 'Bearer token.invalido';

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('4. Permitir acceso con token válido', () => {
    const token = jwt.sign(
      { id_usuario: 1, rol: 'PACIENTE' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    req.headers.authorization = `Bearer ${token}`;

    verificarToken(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.usuario.id_usuario).toBe(1);
    expect(req.usuario.rol).toBe('PACIENTE');
  });

  test('5. Rechazar token expirado', () => {
    const token = jwt.sign(
      { id_usuario: 1 },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    req.headers.authorization = `Bearer ${token}`;

    verificarToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
