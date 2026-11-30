import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const router = inject(Router);
  const token = localStorage.getItem('token');

  // Estas rutas no necesitan (ni deben enviar) el JWT.
  const esAutenticacion =
    req.url.includes('/auth/login') ||
    req.url.includes('/auth/registro') ||
    req.url.includes('/auth/olvide-password') ||
    req.url.includes('/auth/restablecer-password');

  if (!token || esAutenticacion) {
    return next(req);
  }

  const request = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {

      // Token vencido o inválido: cerrar sesión y volver al login.
      if (error.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('usuario');
        router.navigate(['/login']);
      }

      return throwError(() => error);
    })
  );
};