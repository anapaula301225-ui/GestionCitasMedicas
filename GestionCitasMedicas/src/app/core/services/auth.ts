
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api';

export interface Usuario {
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string | null;
  telefono: string | null;
  fecha_nacimiento?: string | null;
  rol: string;
  estado: string;
}

export interface LoginResponse {
  estado: string;
  mensaje: string;
  token: string;
  usuario: Usuario;
}

export interface RegistroResponse {
  estado: string;
  mensaje: string;
  usuario: Usuario;
}

export interface PerfilResponse {
  estado: string;
  mensaje: string;
  usuario: Usuario;
}

export interface DatosPerfil {
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  fecha_nacimiento: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly TOKEN_KEY = 'token';
  private readonly USER_KEY = 'usuario';

  constructor(private api: ApiService) {}

  registrar(datos: {
    dni: string;
    nombre: string;
    apellido: string;
    correo: string;
    password: string;
    telefono: string;
    fecha_nacimiento: string;
  }): Observable<RegistroResponse> {
    return this.api.post<RegistroResponse>('auth/registro', {
      dni: datos.dni.trim(),
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      correo: datos.correo.trim(),
      password: datos.password,
      rol: 'PACIENTE',
      telefono: datos.telefono.trim(),
      fecha_nacimiento: datos.fecha_nacimiento
    });
  }

  login(
    dni: string,
    password: string
  ): Observable<LoginResponse> {
    return this.api.post<LoginResponse>('auth/login', {
      dni: dni.trim(),
      password
    });
  }

    olvidePassword(
    correo: string
  ): Observable<{ estado: string; mensaje: string }> {
    return this.api.post<{ estado: string; mensaje: string }>(
      'auth/olvide-password',
      { correo: correo.trim() }
    );
  }

  restablecerPassword(
    token: string,
    password: string
  ): Observable<{ estado: string; mensaje: string }> {
    return this.api.post<{ estado: string; mensaje: string }>(
      'auth/restablecer-password',
      { token, password }
    );
  }

  guardarSesion(respuesta: LoginResponse): void {
    localStorage.setItem(this.TOKEN_KEY, respuesta.token);
    localStorage.setItem(
      this.USER_KEY,
      JSON.stringify(respuesta.usuario)
    );
  }

  obtenerToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  obtenerUsuario(): Usuario | null {
    const usuario = localStorage.getItem(this.USER_KEY);

    if (!usuario) {
      return null;
    }

    try {
      return JSON.parse(usuario) as Usuario;
    } catch {
      this.cerrarSesion();
      return null;
    }
  }

  obtenerIdUsuario(): number | null {
    return this.obtenerUsuario()?.id_usuario ?? null;
  }

  obtenerRol(): string | null {
    return this.obtenerUsuario()?.rol ?? null;
  }

  estaAutenticado(): boolean {
    return !!this.obtenerToken();
  }

  tieneRol(rol: string): boolean {
    return this.obtenerRol()?.toUpperCase() === rol.toUpperCase();
  }

  obtenerPerfil(): Observable<PerfilResponse> {
    return this.api.get<PerfilResponse>('auth/perfil').pipe(
      tap((respuesta) => {
        this.actualizarUsuarioLocal(respuesta.usuario);
      })
    );
  }

  actualizarPerfil(
    datos: DatosPerfil
  ): Observable<PerfilResponse> {
    return this.api.put<PerfilResponse>(
      'auth/perfil',
      datos
    ).pipe(
      tap((respuesta) => {
        this.actualizarUsuarioLocal(respuesta.usuario);
      })
    );
  }

  private actualizarUsuarioLocal(usuario: Usuario): void {
    const usuarioActual = this.obtenerUsuario();

    if (!usuarioActual) {
      return;
    }

    // Conserva los datos de sesión y actualiza la información
    // personal devuelta por el servidor.
    const usuarioActualizado: Usuario = {
      ...usuarioActual,
      ...usuario
    };

    localStorage.setItem(
      this.USER_KEY,
      JSON.stringify(usuarioActualizado)
    );
  }

  iniciarSesion(
    dni: string,
    password: string
  ): Observable<LoginResponse> {
    return this.login(dni, password).pipe(
      tap((respuesta) => {
        this.guardarSesion(respuesta);
      })
    );
  }

  cerrarSesion(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }
}
