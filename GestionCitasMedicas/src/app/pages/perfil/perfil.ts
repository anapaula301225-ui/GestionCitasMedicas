
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  finalize,
  timeout
} from 'rxjs';

import {
  AuthService,
  DatosPerfil,
  Usuario
} from '../../core/services/auth';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class PerfilComponent implements OnInit {

  usuario: Usuario | null = null;

  formulario: DatosPerfil = {
    dni: '',
    nombre: '',
    apellido: '',
    correo: '',
    telefono: '',
    fecha_nacimiento: ''
  };

  cargando = false;
  guardando = false;
  editando = false;

  mensajeExito = '';
  mensajeError = '';

  constructor(
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarPerfil();
  }

  // ========================================
  // CARGAR PERFIL
  // ========================================

  cargarPerfil(): void {
    if (this.cargando) return;

    this.cargando = true;
    this.limpiarMensajes();
    this.cdr.detectChanges();

    this.authService.obtenerPerfil()
      .pipe(
        timeout(15000),
        finalize(() => {
          this.cargando = false;
          this.cdr.detectChanges();

          console.log(
            'FINALIZÓ LA CARGA DEL PERFIL:',
            this.cargando
          );
        })
      )
      .subscribe({
        next: (respuesta) => {
          console.log('RESPUESTA PERFIL:', respuesta);

          if (!respuesta?.usuario) {
            this.mensajeError =
              'El servidor no devolvió los datos del usuario.';
            return;
          }

          this.usuario = respuesta.usuario;
          this.cargarFormulario(respuesta.usuario);

          console.log('USUARIO CARGADO:', this.usuario);
        },

        error: (error) => {
          console.error('ERROR AL CARGAR PERFIL:', error);

          this.mensajeError =
            error?.name === 'TimeoutError'
              ? 'La solicitud tardó demasiado. Intenta nuevamente.'
              : error?.error?.mensaje ||
                'No se pudo cargar tu perfil. Intenta nuevamente.';
        }
      });
  }

  // ========================================
  // COPIAR DATOS AL FORMULARIO
  // ========================================

  private cargarFormulario(usuario: Usuario): void {
    this.formulario = {
      dni: usuario.dni ?? '',
      nombre: usuario.nombre ?? '',
      apellido: usuario.apellido ?? '',
      correo: usuario.correo ?? '',
      telefono: usuario.telefono ?? '',
      fecha_nacimiento: this.formatearFecha(
        usuario.fecha_nacimiento
      )
    };
  }

  private formatearFecha(
    fecha: string | null | undefined
  ): string {
    if (!fecha) return '';

    if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) {
      return fecha.substring(0, 10);
    }

    return '';
  }

  // ========================================
  // INICIAR EDICIÓN
  // ========================================

  iniciarEdicion(): void {
    this.limpiarMensajes();

    if (!this.usuario) return;

    this.cargarFormulario(this.usuario);
    this.editando = true;

    this.cdr.detectChanges();
  }

  // ========================================
  // CANCELAR EDICIÓN
  // ========================================

  cancelarEdicion(): void {
    if (this.guardando) return;

    if (this.usuario) {
      this.cargarFormulario(this.usuario);
    }

    this.editando = false;
    this.limpiarMensajes();

    this.cdr.detectChanges();
  }

  // ========================================
  // GUARDAR CAMBIOS
  // ========================================

  guardarCambios(): void {
    if (this.guardando) {
      console.warn('Ya existe una actualización en proceso.');
      return;
    }

    this.limpiarMensajes();

    const dni = this.formulario.dni.trim();
    const nombre = this.formulario.nombre.trim();
    const apellido = this.formulario.apellido.trim();
    const correo = this.formulario.correo.trim();
    const telefono = this.formulario.telefono.trim();
    const fecha = this.formulario.fecha_nacimiento;

    // Validar campos obligatorios
    if (!dni || !nombre || !apellido) {
      this.mensajeError =
        'Completa el DNI, nombre y apellido.';
      return;
    }

    // Validar DNI
    if (!/^\d{8}$/.test(dni)) {
      this.mensajeError =
        'El DNI debe contener exactamente 8 dígitos.';
      return;
    }

    // Validar correo
    if (
      correo &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
    ) {
      this.mensajeError =
        'Ingresa un correo electrónico válido.';
      return;
    }

    // Validar fecha de nacimiento
    if (fecha && fecha > this.fechaActual()) {
      this.mensajeError =
        'La fecha de nacimiento no puede ser futura.';
      return;
    }

    const datos: DatosPerfil = {
      dni,
      nombre,
      apellido,
      correo,
      telefono,
      fecha_nacimiento: fecha
    };

    console.log('ENVIANDO ACTUALIZACIÓN:', datos);

    this.guardando = true;
    this.cdr.detectChanges();

    this.authService.actualizarPerfil(datos)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.guardando = false;

          console.log(
            'FINALIZÓ EL GUARDADO. Estado:',
            this.guardando
          );

          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (respuesta) => {
          console.log(
            'RESPUESTA ACTUALIZACIÓN:',
            respuesta
          );

          if (!respuesta?.usuario) {
            this.mensajeError =
              'El servidor no devolvió los datos actualizados.';
            return;
          }

          this.usuario = respuesta.usuario;
          this.cargarFormulario(respuesta.usuario);

          this.editando = false;

          this.mensajeExito =
            respuesta.mensaje ||
            'Tu perfil se actualizó correctamente.';

          console.log(
            'PERFIL ACTUALIZADO CORRECTAMENTE.'
          );
        },

        error: (error) => {
          console.error(
            'ERROR AL ACTUALIZAR PERFIL:',
            error
          );

          if (error?.name === 'TimeoutError') {
            this.mensajeError =
              'El servidor tardó demasiado en responder. ' +
              'Verifica si los cambios se guardaron antes de intentarlo nuevamente.';
          } else {
            this.mensajeError =
              error?.error?.mensaje ||
              'No se pudieron guardar los cambios. Intenta nuevamente.';
          }
        }
      });
  }

  // ========================================
  // FECHA ACTUAL
  // ========================================

  fechaActual(): string {
    const fecha = new Date();

    const anio = fecha.getFullYear();
    const mes = String(
      fecha.getMonth() + 1
    ).padStart(2, '0');

    const dia = String(
      fecha.getDate()
    ).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  // ========================================
  // NOMBRE COMPLETO
  // ========================================

  get nombreCompleto(): string {
    return `${this.usuario?.nombre ?? ''} ${
      this.usuario?.apellido ?? ''
    }`.trim();
  }

  // ========================================
  // INICIALES DEL USUARIO
  // ========================================

  get iniciales(): string {
    const nombre =
      this.usuario?.nombre?.trim() ?? '';

    const apellido =
      this.usuario?.apellido?.trim() ?? '';

    const resultado =
      `${nombre.charAt(0)}${apellido.charAt(0)}`;

    return resultado || 'U';
  }

  // ========================================
  // TEXTO DEL ROL
  // ========================================

  get rolTexto(): string {
    const rol =
      this.usuario?.rol?.toUpperCase() ?? '';

    const roles: Record<string, string> = {
      ADMIN: 'Administrador',
      PACIENTE: 'Paciente',
      MEDICO: 'Médico',
      MÉDICO: 'Médico',
      DOCTOR: 'Médico',
      SUPERADMIN: 'Superadministrador'
    };

    return roles[rol] || rol;
  }

  // ========================================
  // LIMPIAR MENSAJES
  // ========================================

  private limpiarMensajes(): void {
    this.mensajeExito = '';
    this.mensajeError = '';
  }
}
