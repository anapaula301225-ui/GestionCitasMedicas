import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

// Unifica los distintos nombres que puede tener un rol.
const normalizarRol = (rol: string | null | undefined): string => {

  const limpio = (rol ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (limpio === 'MEDICO') {
    return 'DOCTOR';
  }

  if (limpio === 'ADMINISTRADOR' || limpio === 'SUPERADMIN') {
    return 'ADMIN';
  }

  return limpio;
};

// Uso en las rutas:  canActivate: [rolGuard], data: { roles: ['ADMIN'] }
export const rolGuard: CanActivateFn = (route) => {

  const authService = inject(AuthService);
  const router = inject(Router);

  const permitidos = (route.data['roles'] as string[] | undefined) ?? [];

  // Sin lista de roles, cualquier usuario autenticado puede entrar.
  if (permitidos.length === 0) {
    return true;
  }

  const rolActual = normalizarRol(authService.obtenerRol());

  if (permitidos.map(normalizarRol).includes(rolActual)) {
    return true;
  }

  return router.createUrlTree(['/dashboard']);
};