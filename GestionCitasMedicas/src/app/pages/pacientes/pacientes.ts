
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';

interface UsuarioDisponible {
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono?: string;
  rol?: string;
}

interface Paciente {
  id_paciente: number;
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono?: string;
  tipo_sangre?: string | null;
  alergias_cronicas?: string | null;
  observaciones_generales?: string | null;
  sexo?: string | null;
  direccion?: string | null;
  fecha_registro?: string | null;
}

interface FormularioPaciente {
  id_usuario: number | null;
  tipo_sangre: string;
  alergias_cronicas: string;
  observaciones_generales: string;
  sexo: string;
  direccion: string;
}

@Component({
  selector: 'app-pacientes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pacientes.html',
  styleUrl: './pacientes.css'
})
export class PacientesComponent implements OnInit {

  pacientes: Paciente[] = [];
  usuarios: UsuarioDisponible[] = [];

  buscando = '';
  cargando = false;
  cargandoUsuarios = false;
  guardando = false;

  mostrarFormulario = false;
  modoEdicion = false;
  pacienteSeleccionado: number | null = null;

  mensaje = '';
  tipoMensaje: 'exito' | 'error' = 'exito';

  formulario: FormularioPaciente = this.formularioVacio();

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const rol = String(this.auth.obtenerRol() ?? '').toUpperCase();

    if (rol !== 'ADMIN' && rol !== 'ADMINISTRADOR') {
      this.mostrarMensaje(
        'No tienes permisos para administrar pacientes.',
        'error'
      );
      return;
    }

    this.cargarUsuarios();
    this.cargarPacientes();
  }

  private formularioVacio(): FormularioPaciente {
    return {
      id_usuario: null,
      tipo_sangre: '',
      alergias_cronicas: '',
      observaciones_generales: '',
      sexo: '',
      direccion: ''
    };
  }

  cargarPacientes(): void {
    this.cargando = true;

    this.api.get<any>('pacientes')
      .pipe(
        finalize(() => {
          this.cargando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (respuesta) => {
          this.pacientes = Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.pacientes)
              ? respuesta.pacientes
              : [];

          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al cargar pacientes:', error);

          this.mostrarMensaje(
            error?.error?.mensaje || 'No se pudieron cargar los pacientes.',
            'error'
          );

          this.cdr.detectChanges();
        }
      });
  }

  cargarUsuarios(): void {
    this.cargandoUsuarios = true;

    this.api.get<any>('usuarios')
      .pipe(
        finalize(() => {
          this.cargandoUsuarios = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (respuesta) => {
          const lista: UsuarioDisponible[] = Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.usuarios)
              ? respuesta.usuarios
              : [];

          this.usuarios = lista.filter((usuario) => {
            const rol = String(usuario.rol ?? '').toUpperCase();

            return rol !== 'ADMIN' && rol !== 'ADMINISTRADOR';
          });

          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al cargar usuarios:', error);

          this.mostrarMensaje(
            'No se pudieron cargar los usuarios para vincular al paciente.',
            'error'
          );

          this.cdr.detectChanges();
        }
      });
  }

  get pacientesFiltrados(): Paciente[] {
    const texto = this.buscando.trim().toLowerCase();

    if (!texto) {
      return this.pacientes;
    }

    return this.pacientes.filter((paciente) => {
      const nombreCompleto =
        `${paciente.nombre ?? ''} ${paciente.apellido ?? ''}`.toLowerCase();

      return (
        nombreCompleto.includes(texto) ||
        String(paciente.dni ?? '').toLowerCase().includes(texto) ||
        String(paciente.correo ?? '').toLowerCase().includes(texto) ||
        String(paciente.tipo_sangre ?? '').toLowerCase().includes(texto) ||
        String(paciente.direccion ?? '').toLowerCase().includes(texto)
      );
    });
  }

  get usuariosDisponibles(): UsuarioDisponible[] {
    return this.usuarios.filter((usuario) => {
      const yaEsPaciente = this.pacientes.some(
        (paciente) =>
          Number(paciente.id_usuario) === Number(usuario.id_usuario) &&
          Number(paciente.id_paciente) !== Number(this.pacienteSeleccionado)
      );

      return !yaEsPaciente;
    });
  }

  get totalPacientes(): number {
    return this.pacientes.length;
  }

  get pacientesConTipoSangre(): number {
    return this.pacientes.filter(
      (paciente) => Boolean(paciente.tipo_sangre?.trim())
    ).length;
  }

  abrirFormulario(): void {
    this.modoEdicion = false;
    this.pacienteSeleccionado = null;
    this.formulario = this.formularioVacio();
    this.mostrarFormulario = true;
    this.mensaje = '';
  }

  editarPaciente(paciente: Paciente): void {
    this.modoEdicion = true;
    this.pacienteSeleccionado = paciente.id_paciente;

    this.formulario = {
      id_usuario: Number(paciente.id_usuario),
      tipo_sangre: paciente.tipo_sangre ?? '',
      alergias_cronicas: paciente.alergias_cronicas ?? '',
      observaciones_generales: paciente.observaciones_generales ?? '',
      sexo: paciente.sexo ?? '',
      direccion: paciente.direccion ?? ''
    };

    this.mostrarFormulario = true;
    this.mensaje = '';
  }

  cerrarFormulario(): void {
    if (this.guardando) {
      return;
    }

    this.mostrarFormulario = false;
    this.modoEdicion = false;
    this.pacienteSeleccionado = null;
    this.formulario = this.formularioVacio();
    this.cdr.detectChanges();
  }

  guardarPaciente(): void {
    if (this.guardando) {
      return;
    }

    if (!this.formulario.id_usuario) {
      this.mostrarMensaje(
        'Selecciona un usuario para vincularlo al paciente.',
        'error'
      );
      return;
    }

    const datos = {
      id_usuario: Number(this.formulario.id_usuario),
      tipo_sangre: this.formulario.tipo_sangre.trim() || null,
      alergias_cronicas: this.formulario.alergias_cronicas.trim() || null,
      observaciones_generales:
        this.formulario.observaciones_generales.trim() || null,
      sexo: this.formulario.sexo.trim() || null,
      direccion: this.formulario.direccion.trim() || null
    };

    this.guardando = true;
    this.mensaje = '';

    const peticion = this.modoEdicion && this.pacienteSeleccionado
      ? this.api.put<any>(
          `pacientes/${this.pacienteSeleccionado}`,
          datos
        )
      : this.api.post<any>('pacientes', datos);

    peticion
      .pipe(
        finalize(() => {
          this.guardando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (respuesta) => {
          this.mostrarMensaje(
            respuesta?.mensaje ||
              (this.modoEdicion
                ? 'Paciente actualizado correctamente.'
                : 'Paciente registrado correctamente.'),
            'exito'
          );

          this.mostrarFormulario = false;
          this.modoEdicion = false;
          this.pacienteSeleccionado = null;
          this.formulario = this.formularioVacio();

          this.cargarPacientes();
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error al guardar paciente:', error);

          this.mostrarMensaje(
            error?.error?.mensaje ||
              'No se pudo guardar el paciente. Verifica los datos e inténtalo nuevamente.',
            'error'
          );

          this.cdr.detectChanges();
        }
      });
  }

  eliminarPaciente(paciente: Paciente): void {
    const nombre = `${paciente.nombre} ${paciente.apellido}`.trim();

    const confirmar = window.confirm(
      `¿Estás segura de eliminar al paciente ${nombre}?\n\n` +
      'Si tiene citas u otros registros relacionados, el sistema podría impedir la eliminación.'
    );

    if (!confirmar) {
      return;
    }

    this.api.delete<any>(`pacientes/${paciente.id_paciente}`)
      .subscribe({
        next: (respuesta) => {
          this.mostrarMensaje(
            respuesta?.mensaje || 'Paciente eliminado correctamente.',
            'exito'
          );

          this.cargarPacientes();
        },
        error: (error) => {
          console.error('Error al eliminar paciente:', error);

          this.mostrarMensaje(
            error?.error?.mensaje ||
              'No se pudo eliminar el paciente porque puede tener registros relacionados.',
            'error'
          );

          this.cdr.detectChanges();
        }
      });
  }

  mostrarMensaje(
    mensaje: string,
    tipo: 'exito' | 'error'
  ): void {
    this.mensaje = mensaje;
    this.tipoMensaje = tipo;
    this.cdr.detectChanges();
  }

  nombreCompleto(paciente: Paciente): string {
    return `${paciente.nombre ?? ''} ${paciente.apellido ?? ''}`.trim();
  }

  formatearFecha(fecha?: string | null): string {
    if (!fecha) {
      return '—';
    }

    const fechaValida = new Date(fecha);

    if (Number.isNaN(fechaValida.getTime())) {
      return fecha;
    }

    return fechaValida.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

}
