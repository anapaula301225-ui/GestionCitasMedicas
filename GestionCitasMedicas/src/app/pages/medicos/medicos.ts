
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/services/api';

interface Medico {
  id_doctor: number;
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono?: string;
  id_especialidad: number;
  especialidad: string;
  colegiatura?: string | null;
  experiencia_anios: number;
  descripcion_profesional?: string | null;
  estado: string;
}

interface UsuarioDisponible {
  id_usuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono?: string;
  rol?: string;
  estado?: string;
}

interface Especialidad {
  id_especialidad: number;
  nombre: string;
  descripcion?: string;
  estado?: string;
}

interface FormularioMedico {
  id_usuario: number | null;
  id_especialidad: number | null;
  colegiatura: string;
  experiencia_anios: number;
  descripcion_profesional: string;
  estado: string;
}

@Component({
  selector: 'app-medicos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './medicos.html',
  styleUrl: './medicos.css'
})
export class MedicosComponent implements OnInit {
  medicos: Medico[] = [];
  usuarios: UsuarioDisponible[] = [];
  especialidades: Especialidad[] = [];

  cargando = false;
  guardando = false;
  cargandoCatalogos = false;
  modalAbierto = false;
  modoEdicion = false;

  mensajeError = '';
  mensajeExito = '';
  busqueda = '';
  filtroEstado = 'Todos';
  filtroEspecialidad = 'Todas';

  medicoSeleccionado: Medico | null = null;

  formulario: FormularioMedico = this.formularioVacio();

  constructor(
    private api: ApiService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarMedicos();
  }

  private formularioVacio(): FormularioMedico {
    return {
      id_usuario: null,
      id_especialidad: null,
      colegiatura: '',
      experiencia_anios: 0,
      descripcion_profesional: '',
      estado: 'Activo'
    };
  }

  private extraerLista<T>(respuesta: any, propiedad: string): T[] {
    if (Array.isArray(respuesta)) {
      return respuesta as T[];
    }

    if (Array.isArray(respuesta?.[propiedad])) {
      return respuesta[propiedad] as T[];
    }

    return [];
  }

  cargarCatalogos(): void {
    this.cargandoCatalogos = true;

    let usuariosListos = false;
    let especialidadesListas = false;

    const finalizarCarga = () => {
      if (usuariosListos && especialidadesListas) {
        this.cargandoCatalogos = false;
        this.cdr.detectChanges();
      }
    };

    this.api.get<any>('usuarios')
      .pipe(finalize(() => {
        usuariosListos = true;
        finalizarCarga();
      }))
      .subscribe({
        next: (respuesta: any) => {
          const lista = this.extraerLista<UsuarioDisponible>(
            respuesta,
            'usuarios'
          );

          this.usuarios = lista.filter((usuario) => {
            const rol = (usuario.rol || '').toLowerCase();
            const estado = (usuario.estado || 'Activo').toLowerCase();

            return (
              !['admin', 'paciente'].includes(rol) &&
              estado === 'activo'
            );
          });

          this.cdr.detectChanges();
        },
        error: (error: any) => {
          console.error('Error al cargar usuarios:', error);
          this.mensajeError =
            'No se pudieron cargar los usuarios. Verifica el backend.';
          this.cdr.detectChanges();
        }
      });

    this.api.get<any>('especialidades')
      .pipe(finalize(() => {
        especialidadesListas = true;
        finalizarCarga();
      }))
      .subscribe({
        next: (respuesta: any) => {
          this.especialidades =
            this.extraerLista<Especialidad>(
              respuesta,
              'especialidades'
            );

          this.cdr.detectChanges();
        },
        error: (error: any) => {
          console.error('Error al cargar especialidades:', error);
          this.mensajeError =
            'No se pudieron cargar las especialidades.';
          this.cdr.detectChanges();
        }
      });
  }

  cargarMedicos(): void {
    this.cargando = true;
    this.mensajeError = '';

    this.api.get<any>('medicos')
      .pipe(finalize(() => {
        this.cargando = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: (respuesta: any) => {
          this.medicos = this.extraerLista<Medico>(
            respuesta,
            'medicos'
          );
          this.cdr.detectChanges();
        },
        error: (error: any) => {
          console.error('Error al cargar médicos:', error);
          this.mensajeError =
            error?.error?.mensaje ||
            'No se pudieron cargar los médicos.';
          this.cdr.detectChanges();
        }
      });
  }

  get medicosFiltrados(): Medico[] {
    const texto = this.busqueda.trim().toLowerCase();

    return this.medicos.filter((medico) => {
      const coincideTexto =
        !texto ||
        `${medico.nombre} ${medico.apellido}`.toLowerCase().includes(texto) ||
        (medico.dni || '').toLowerCase().includes(texto) ||
        (medico.correo || '').toLowerCase().includes(texto) ||
        (medico.especialidad || '').toLowerCase().includes(texto) ||
        (medico.colegiatura || '').toLowerCase().includes(texto);

      const coincideEstado =
        this.filtroEstado === 'Todos' ||
        medico.estado?.toLowerCase() === this.filtroEstado.toLowerCase();

      const coincideEspecialidad =
        this.filtroEspecialidad === 'Todas' ||
        String(medico.id_especialidad) === this.filtroEspecialidad;

      return coincideTexto && coincideEstado && coincideEspecialidad;
    });
  }

  get totalActivos(): number {
    return this.medicos.filter(
      medico => medico.estado?.toLowerCase() === 'activo'
    ).length;
  }

  get totalInactivos(): number {
    return this.medicos.filter(
      medico => medico.estado?.toLowerCase() !== 'activo'
    ).length;
  }

  get totalEspecialidades(): number {
    return new Set(
      this.medicos.map(medico => medico.id_especialidad)
    ).size;
  }

  abrirNuevo(): void {
    this.mensajeError = '';
    this.mensajeExito = '';
    this.modoEdicion = false;
    this.medicoSeleccionado = null;
    this.formulario = this.formularioVacio();
    this.modalAbierto = true;
  }

  abrirEdicion(medico: Medico): void {
    this.mensajeError = '';
    this.mensajeExito = '';
    this.modoEdicion = true;
    this.medicoSeleccionado = medico;

    this.formulario = {
      id_usuario: medico.id_usuario,
      id_especialidad: medico.id_especialidad,
      colegiatura: medico.colegiatura || '',
      experiencia_anios: Number(medico.experiencia_anios) || 0,
      descripcion_profesional: medico.descripcion_profesional || '',
      estado: medico.estado || 'Activo'
    };

    this.modalAbierto = true;
  }

  cerrarModal(): void {
    if (this.guardando) {
      return;
    }

    this.modalAbierto = false;
    this.medicoSeleccionado = null;
    this.mensajeError = '';
  }

  guardarMedico(): void {
    this.mensajeError = '';
    this.mensajeExito = '';

    if (!this.formulario.id_usuario) {
      this.mensajeError = 'Selecciona un usuario para el médico.';
      return;
    }

    if (!this.formulario.id_especialidad) {
      this.mensajeError = 'Selecciona una especialidad.';
      return;
    }

    if (
      !Number.isFinite(Number(this.formulario.experiencia_anios)) ||
      Number(this.formulario.experiencia_anios) < 0
    ) {
      this.mensajeError = 'La experiencia no puede ser negativa.';
      return;
    }

    const usuarioYaAsignado = this.medicos.some(
      medico =>
        medico.id_usuario === Number(this.formulario.id_usuario) &&
        medico.id_doctor !== this.medicoSeleccionado?.id_doctor
    );

    if (usuarioYaAsignado) {
      this.mensajeError =
        'Este usuario ya está registrado como médico.';
      return;
    }

    const datos = {
      id_usuario: Number(this.formulario.id_usuario),
      id_especialidad: Number(this.formulario.id_especialidad),
      colegiatura: this.formulario.colegiatura.trim() || null,
      experiencia_anios: Number(this.formulario.experiencia_anios) || 0,
      descripcion_profesional:
        this.formulario.descripcion_profesional.trim() || null,
      estado: this.formulario.estado
    };

    this.guardando = true;

    const peticion = this.modoEdicion && this.medicoSeleccionado
      ? this.api.put<any>(
          `medicos/${this.medicoSeleccionado.id_doctor}`,
          datos
        )
      : this.api.post<any>('medicos', datos);

    peticion
      .pipe(finalize(() => {
        this.guardando = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: (respuesta: any) => {
          this.modalAbierto = false;
          this.mensajeError = '';
          this.mensajeExito =
            respuesta?.mensaje ||
            (this.modoEdicion
              ? 'Médico actualizado correctamente.'
              : 'Médico registrado correctamente.');

          this.medicoSeleccionado = null;
          this.cargarMedicos();
          this.cdr.detectChanges();
        },
        error: (error: any) => {
          console.error('Error al guardar médico:', error);

          this.mensajeError =
            error?.error?.mensaje ||
            'No se pudo guardar el médico. Verifica los datos.';
          this.cdr.detectChanges();
        }
      });
  }

  cambiarEstado(medico: Medico): void {
    const nuevoEstado =
      medico.estado?.toLowerCase() === 'activo' ? 'Inactivo' : 'Activo';

    const confirmar = window.confirm(
      `¿Deseas cambiar el estado de ${medico.nombre} ${medico.apellido} a ${nuevoEstado}?`
    );

    if (!confirmar) {
      return;
    }

    this.api.put<any>(`medicos/${medico.id_doctor}`, {
      id_usuario: medico.id_usuario,
      id_especialidad: medico.id_especialidad,
      colegiatura: medico.colegiatura || null,
      experiencia_anios: Number(medico.experiencia_anios) || 0,
      descripcion_profesional: medico.descripcion_profesional || null,
      estado: nuevoEstado
    }).subscribe({
      next: () => {
        this.mensajeExito = `Estado cambiado a ${nuevoEstado}.`;
        this.cargarMedicos();
      },
      error: (error: any) => {
        console.error('Error al cambiar estado:', error);
        this.mensajeError =
          error?.error?.mensaje ||
          'No se pudo cambiar el estado del médico.';
        this.cdr.detectChanges();
      }
    });
  }

  eliminarMedico(medico: Medico): void {
    const confirmar = window.confirm(
      `¿Seguro que deseas eliminar al médico ${medico.nombre} ${medico.apellido}?\n\n` +
      'Si tiene citas u otros registros relacionados, el sistema podría impedirlo.'
    );

    if (!confirmar) {
      return;
    }

    this.mensajeError = '';
    this.mensajeExito = '';

    this.api.delete<any>(`medicos/${medico.id_doctor}`).subscribe({
      next: (respuesta: any) => {
        this.mensajeExito =
          respuesta?.mensaje || 'Médico eliminado correctamente.';
        this.cargarMedicos();
      },
      error: (error: any) => {
        console.error('Error al eliminar médico:', error);
        this.mensajeError =
          error?.error?.mensaje ||
          'No se pudo eliminar el médico porque podría tener registros relacionados.';
        this.cdr.detectChanges();
      }
    });
  }

  nombreCompleto(medico: Medico): string {
    return `${medico.nombre || ''} ${medico.apellido || ''}`.trim();
  }

  iniciales(medico: Medico): string {
    const nombre = (medico.nombre || '').trim();
    const apellido = (medico.apellido || '').trim();

    return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase() || 'M';
  }

  trackByMedico(_index: number, medico: Medico): number {
    return medico.id_doctor;
  }
}
