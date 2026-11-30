import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';

interface UsuarioAdmin {
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string | null;
  telefono: string | null;
  rol: string;
  estado: string;
}

interface FormularioUsuario {
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  password: string;
  rol: string;
  estado: string;
}

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css'
})
export class UsuariosComponent implements OnInit {
  usuarios: UsuarioAdmin[] = [];
  cargando = false;
  guardando = false;

  error = '';
  mensaje = '';
  busqueda = '';
  filtroRol = 'TODOS';
  filtroEstado = 'TODOS';

  modalAbierto = false;
  modoEdicion = false;
  usuarioEditando: number | null = null;

  formulario: FormularioUsuario = this.formularioVacio();

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const rol = (this.auth.obtenerRol() ?? '').toUpperCase();

    if (rol !== 'ADMIN' && rol !== 'ADMINISTRADOR') {
      this.router.navigate(['/dashboard']);
      return;
    }

    this.cargarUsuarios();
  }

  get usuariosFiltrados(): UsuarioAdmin[] {
    const termino = this.busqueda.trim().toLowerCase();

    return this.usuarios.filter(usuario => {
      const texto = [
        usuario.dni,
        usuario.nombre,
        usuario.apellido,
        usuario.correo ?? '',
        usuario.telefono ?? ''
      ].join(' ').toLowerCase();

      const coincideTexto =
        !termino || texto.includes(termino);

      const coincideRol =
        this.filtroRol === 'TODOS' ||
        usuario.rol.toUpperCase() === this.filtroRol;

      const coincideEstado =
        this.filtroEstado === 'TODOS' ||
        usuario.estado.toUpperCase() === this.filtroEstado;

      return coincideTexto && coincideRol && coincideEstado;
    });
  }

  get totalActivos(): number {
    return this.usuarios.filter(usuario =>
      ['ACTIVO', 'ACTIVA', 'ACTIVADO', 'ACTIVE'].includes(
        usuario.estado.toUpperCase()
      )
    ).length;
  }

  get totalPacientes(): number {
    return this.usuarios.filter(usuario =>
      usuario.rol.toUpperCase() === 'PACIENTE'
    ).length;
  }

  get totalDoctores(): number {
    return this.usuarios.filter(usuario =>
      ['DOCTOR', 'MEDICO', 'MÉDICO'].includes(
        usuario.rol.toUpperCase()
      )
    ).length;
  }

  cargarUsuarios(): void {
    this.cargando = true;
    this.error = '';
    this.mensaje = '';

    this.api.get<unknown>('usuarios')
      .pipe(
        finalize(() => {
          this.cargando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: respuesta => {
          const registros = this.extraerUsuarios(respuesta);

          this.usuarios = registros.map(usuario => ({
            ...usuario,
            id_usuario: Number(usuario.id_usuario),
            dni: String(usuario.dni ?? ''),
            nombre: String(usuario.nombre ?? ''),
            apellido: String(usuario.apellido ?? ''),
            correo: usuario.correo ?? null,
            telefono: usuario.telefono ?? null,
            rol: String(usuario.rol ?? ''),
            estado: String(usuario.estado ?? '')
          }));

          this.error = '';
          this.cdr.detectChanges();
        },
        error: err => {
          this.usuarios = [];
          this.error = this.mensajeError(
            err,
            'No se pudo cargar la lista de usuarios.'
          );
          this.cdr.detectChanges();
        }
      });
  }

  private extraerUsuarios(
    respuesta: unknown
  ): UsuarioAdmin[] {
    if (Array.isArray(respuesta)) {
      return respuesta as UsuarioAdmin[];
    }

    if (respuesta && typeof respuesta === 'object') {
      const objeto = respuesta as Record<string, unknown>;

      if (Array.isArray(objeto['usuarios'])) {
        return objeto['usuarios'] as UsuarioAdmin[];
      }

      if (Array.isArray(objeto['data'])) {
        return objeto['data'] as UsuarioAdmin[];
      }
    }

    return [];
  }

  abrirNuevo(): void {
    this.modoEdicion = false;
    this.usuarioEditando = null;
    this.formulario = this.formularioVacio();
    this.error = '';
    this.mensaje = '';
    this.modalAbierto = true;
  }

  abrirEdicion(usuario: UsuarioAdmin): void {
    this.modoEdicion = true;
    this.usuarioEditando = usuario.id_usuario;

    this.formulario = {
      dni: usuario.dni,
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      correo: usuario.correo ?? '',
      telefono: usuario.telefono ?? '',
      password: '',
      rol: usuario.rol.toUpperCase(),
      estado: usuario.estado.toUpperCase()
    };

    this.error = '';
    this.mensaje = '';
    this.modalAbierto = true;
  }

  cerrarModal(): void {
    if (this.guardando) {
      return;
    }

    this.modalAbierto = false;
    this.error = '';
  }

  guardarUsuario(): void {
    this.error = '';
    this.mensaje = '';

    const datos = {
      dni: this.formulario.dni.trim(),
      nombre: this.formulario.nombre.trim(),
      apellido: this.formulario.apellido.trim(),
      correo: this.formulario.correo.trim(),
      telefono: this.formulario.telefono.trim(),
      rol: this.formulario.rol,
      estado: this.formulario.estado,
      ...(this.formulario.password
        ? { password: this.formulario.password }
        : {})
    };

    if (
      !datos.dni ||
      !datos.nombre ||
      !datos.apellido ||
      !datos.rol
    ) {
      this.error = 'Completa los campos obligatorios.';
      return;
    }

    if (
      !this.modoEdicion &&
      !this.formulario.password.trim()
    ) {
      this.error =
        'La contraseña es obligatoria para un usuario nuevo.';
      return;
    }

    if (
      datos.correo &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)
    ) {
      this.error = 'Ingresa un correo electrónico válido.';
      return;
    }

    this.guardando = true;

    const peticion =
      this.modoEdicion && this.usuarioEditando !== null
        ? this.api.put<unknown>(
            `usuarios/${this.usuarioEditando}`,
            datos
          )
        : this.api.post<unknown>('usuarios', datos);

    peticion
      .pipe(
        finalize(() => {
          this.guardando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          const estabaEditando = this.modoEdicion;

          this.modalAbierto = false;
          this.mensaje = estabaEditando
            ? 'Usuario actualizado correctamente.'
            : 'Usuario registrado correctamente.';

          this.cargarUsuarios();
          this.cdr.detectChanges();
        },
        error: err => {
          this.error = this.mensajeError(
            err,
            'No se pudo guardar el usuario.'
          );
          this.cdr.detectChanges();
        }
      });
  }

  eliminarUsuario(usuario: UsuarioAdmin): void {
    const idActual = this.auth.obtenerIdUsuario();

    if (usuario.id_usuario === idActual) {
      this.error =
        'No puedes eliminar tu propio usuario desde esta pantalla.';
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas eliminar al usuario ${usuario.nombre} ${usuario.apellido}?`
    );

    if (!confirmar) {
      return;
    }

    this.error = '';
    this.mensaje = '';

    this.api.delete<unknown>(
      `usuarios/${usuario.id_usuario}`
    )
      .pipe(
        finalize(() => {
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.mensaje = 'Usuario eliminado correctamente.';
          this.cargarUsuarios();
          this.cdr.detectChanges();
        },
        error: err => {
          this.error = this.mensajeError(
            err,
            'No se pudo eliminar el usuario.'
          );
          this.cdr.detectChanges();
        }
      });
  }

  limpiarFiltros(): void {
    this.busqueda = '';
    this.filtroRol = 'TODOS';
    this.filtroEstado = 'TODOS';
  }

  nombreCompleto(usuario: UsuarioAdmin): string {
    return `${usuario.nombre} ${usuario.apellido}`.trim();
  }

  claseEstado(estado: string): string {
    const valor = estado.toUpperCase();

    if (
      ['ACTIVO', 'ACTIVA', 'ACTIVADO', 'ACTIVE'].includes(valor)
    ) {
      return 'activo';
    }

    if (
      ['INACTIVO', 'INACTIVA', 'INACTIVADO', 'INACTIVE'].includes(valor)
    ) {
      return 'inactivo';
    }

    return 'otro';
  }

  etiquetaRol(rol: string): string {
    const valor = rol.toUpperCase();

    if (
      valor === 'ADMIN' ||
      valor === 'ADMINISTRADOR'
    ) {
      return 'Administrador';
    }

    if (valor === 'PACIENTE') {
      return 'Paciente';
    }

    if (
      ['DOCTOR', 'MEDICO', 'MÉDICO'].includes(valor)
    ) {
      return 'Médico';
    }

    return rol || 'Sin rol';
  }

  private formularioVacio(): FormularioUsuario {
    return {
      dni: '',
      nombre: '',
      apellido: '',
      correo: '',
      telefono: '',
      password: '',
      rol: 'PACIENTE',
      estado: 'ACTIVO'
    };
  }

  private mensajeError(
    err: unknown,
    predeterminado: string
  ): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No se pudo conectar con el servidor. Comprueba que el backend esté iniciado.';
      }

      if (err.status === 401) {
        return 'Tu sesión ha expirado o no estás autenticado. Vuelve a iniciar sesión.';
      }

      if (err.status === 403) {
        return 'No tienes permisos para realizar esta operación.';
      }

      const cuerpo = err.error as {
        mensaje?: string;
        message?: string;
        error?: string;
      } | null;

      return (
        cuerpo?.mensaje ||
        cuerpo?.message ||
        cuerpo?.error ||
        predeterminado
      );
    }

    return predeterminado;
  }
}