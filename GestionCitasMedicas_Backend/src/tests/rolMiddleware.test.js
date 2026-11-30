
const { autorizarRoles } = require('../middlewares/rolMiddleware');describe('Pruebas unitarias - Gestión de Citas Médicas', () => {
  let req, res, next;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    next = jest.fn();
  });

  test('Rechazar usuario sin sesión', () => {
    autorizarRoles('ADMIN')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('Permitir acceso al administrador', () => {
    req.usuario = { rol: 'ADMIN' };
    autorizarRoles('ADMIN')(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('Rechazar usuario sin permisos', () => {
    req.usuario = { rol: 'PACIENTE' };
    autorizarRoles('ADMIN')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('Aceptar roles sin distinguir mayúsculas', () => {
    req.usuario = { rol: 'medico' };
    autorizarRoles('MEDICO')(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('Aceptar roles con o sin tilde', () => {
    req.usuario = { rol: 'MÉDICO' };
    autorizarRoles('MEDICO')(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
