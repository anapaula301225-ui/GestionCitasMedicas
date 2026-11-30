
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Medico {
  id_doctor: number;
  dni: string;
  nombre: string;
  apellido: string;
  nombre_completo?: string;
}

interface Horario {
  id_horario?: number;
  id_doctor: number;
  dni?: string;
  nombre?: string;
  apellido?: string;
  nombre_completo?: string;
  dia_semana: string;
  hora_inicio: string;
  hora_fin: string;
  duracion_cita_min: number;
}

interface Respuesta {
  estado?: string;
  mensaje?: string;
  cantidad?: number;
  horarios?: Horario[];
  horario?: Horario;
  medicos?: Medico[];
  doctores?: Medico[];
  id_horario?: number;
}

@Component({
  selector: 'app-horarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './horarios.html',
  styleUrl: './horarios.css',
})
export class Horarios implements OnInit {
  private readonly apiUrl = `${environment.apiUrl}/horarios`;
  private readonly medicosUrl = `${environment.apiUrl}/medicos`;
  readonly diasSemana = [
    'Lunes',
    'Martes',
    'Miercoles',
    'Jueves',
    'Viernes',
    'Sabado',
    'Domingo',
  ];

  horarios: Horario[] = [];
  medicos: Medico[] = [];
  terminoBusqueda = '';

  cargando = false;
  cargandoMedicos = false;
  guardando = false;
  mostrandoFormulario = false;
  modoEdicion = false;

  idSeleccionado: number | null = null;
  mensaje = '';
  tipoMensaje: 'exito' | 'error' = 'exito';

  horario: Horario = this.horarioVacio();

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.listarHorarios();
    this.listarMedicos();
  }

  private horarioVacio(): Horario {
    return {
      id_doctor: 0,
      dia_semana: 'Lunes',
      hora_inicio: '08:00',
      hora_fin: '13:00',
      duracion_cita_min: 30,
    };
  }

  private obtenerHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');

    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  listarHorarios(): void {
    this.cargando = true;

    this.http.get<Respuesta>(this.apiUrl, {
      headers: this.obtenerHeaders(),
    }).subscribe({
      next: (respuesta) => {
        this.horarios = (respuesta.horarios ?? []).map((item) => ({
          ...item,
          hora_inicio: this.normalizarHora(item.hora_inicio),
          hora_fin: this.normalizarHora(item.hora_fin),
          duracion_cita_min: Number(item.duracion_cita_min),
        }));
        this.cargando = false;
      },
      error: (error) => {
        this.cargando = false;
        this.mostrarMensaje(
          error.error?.mensaje ??
            (error.status === 401 || error.status === 403
              ? 'Tu sesión no es válida o no tienes permiso. Inicia sesión nuevamente.'
              : 'No se pudieron cargar los horarios. Verifica que el servidor esté activo.'),
          'error'
        );
      },
    });
  }

  listarMedicos(): void {
    this.cargandoMedicos = true;

    this.http.get<Respuesta>(this.medicosUrl, {
      headers: this.obtenerHeaders(),
    }).subscribe({
      next: (respuesta) => {
        this.medicos = (respuesta.medicos ?? respuesta.doctores ?? []).map(
          (medico) => ({
            ...medico,
            nombre_completo:
              medico.nombre_completo ??
              `${medico.nombre ?? ''} ${medico.apellido ?? ''}`.trim(),
          })
        );
        this.cargandoMedicos = false;
      },
      error: () => {
        this.cargandoMedicos = false;
        this.medicos = [];
        this.mostrarMensaje(
          'No se pudo cargar la lista de médicos. Verifica la ruta GET /api/medicos.',
          'error'
        );
      },
    });
  }

  private normalizarHora(hora: string): string {
    return hora ? hora.substring(0, 5) : '';
  }

  get horariosFiltrados(): Horario[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();

    if (!termino) {
      return this.horarios;
    }

    return this.horarios.filter((item) => {
      const medico = item.nombre_completo ??
        `${item.nombre ?? ''} ${item.apellido ?? ''}`;

      return [
        medico,
        item.dni ?? '',
        item.dia_semana,
        item.hora_inicio,
        item.hora_fin,
        String(item.duracion_cita_min),
      ].some((valor) => valor.toLowerCase().includes(termino));
    });
  }

  get totalMedicos(): number {
    return new Set(this.horarios.map((item) => item.id_doctor)).size;
  }

  get duracionPromedio(): number {
    if (!this.horarios.length) {
      return 0;
    }

    const total = this.horarios.reduce(
      (suma, item) => suma + Number(item.duracion_cita_min || 0),
      0
    );

    return Math.round(total / this.horarios.length);
  }

  
nombreMedico(item: Horario): string {
  return (
    item.nombre_completo ||
    `${item.nombre ?? ''} ${item.apellido ?? ''}`.trim() ||
    `Médico #${item.id_doctor}`
  );
}

  abrirFormulario(): void {
    this.modoEdicion = false;
    this.idSeleccionado = null;
    this.horario = this.horarioVacio();
    this.mensaje = '';
    this.mostrandoFormulario = true;
  }

  editarHorario(item: Horario): void {
    this.modoEdicion = true;
    this.idSeleccionado = item.id_horario ?? null;
    this.horario = {
      id_horario: item.id_horario,
      id_doctor: Number(item.id_doctor),
      dia_semana: item.dia_semana,
      hora_inicio: this.normalizarHora(item.hora_inicio),
      hora_fin: this.normalizarHora(item.hora_fin),
      duracion_cita_min: Number(item.duracion_cita_min),
    };
    this.mensaje = '';
    this.mostrandoFormulario = true;
  }

  cerrarFormulario(): void {
    if (this.guardando) {
      return;
    }

    this.mostrandoFormulario = false;
    this.horario = this.horarioVacio();
    this.idSeleccionado = null;
    this.mensaje = '';
  }

  guardarHorario(): void {
    const idDoctor = Number(this.horario.id_doctor);
    const inicio = this.normalizarHora(this.horario.hora_inicio);
    const fin = this.normalizarHora(this.horario.hora_fin);
    const duracion = Number(this.horario.duracion_cita_min);

    if (!idDoctor || !this.medicos.some((m) => Number(m.id_doctor) === idDoctor)) {
      this.mostrarMensaje('Selecciona un médico válido.', 'error');
      return;
    }

    if (!this.diasSemana.includes(this.horario.dia_semana)) {
      this.mostrarMensaje('Selecciona un día de la semana válido.', 'error');
      return;
    }

    if (!inicio || !fin || inicio >= fin) {
      this.mostrarMensaje(
        'La hora de inicio debe ser menor que la hora de fin.',
        'error'
      );
      return;
    }

    if (
      !Number.isInteger(duracion) ||
      duracion < 10 ||
      duracion > 240
    ) {
      this.mostrarMensaje(
        'La duración debe ser un número entero entre 10 y 240 minutos.',
        'error'
      );
      return;
    }

    const datos = {
      id_doctor: idDoctor,
      dia_semana: this.horario.dia_semana,
      hora_inicio: inicio,
      hora_fin: fin,
      duracion_cita_min: duracion,
    };

    this.guardando = true;
    this.mensaje = '';

    const peticion = this.modoEdicion && this.idSeleccionado !== null
      ? this.http.put<Respuesta>(
          `${this.apiUrl}/${this.idSeleccionado}`,
          datos,
          { headers: this.obtenerHeaders() }
        )
      : this.http.post<Respuesta>(
          this.apiUrl,
          datos,
          { headers: this.obtenerHeaders() }
        );

    peticion.subscribe({
      next: (respuesta) => {
        this.guardando = false;
        this.mostrandoFormulario = false;
        this.mostrarMensaje(
          respuesta.mensaje ??
            (this.modoEdicion
              ? 'Horario actualizado correctamente.'
              : 'Horario registrado correctamente.'),
          'exito'
        );
        this.listarHorarios();
      },
      error: (error) => {
        this.guardando = false;
        this.mostrarMensaje(
          error.error?.mensaje ?? 'No se pudo guardar el horario.',
          'error'
        );
      },
    });
  }

  eliminarHorario(item: Horario): void {
    if (!item.id_horario) {
      this.mostrarMensaje('No se encontró el ID del horario.', 'error');
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas eliminar el horario de ${this.nombreMedico(item)} del día ${item.dia_semana}?`
    );

    if (!confirmar) {
      return;
    }

    this.http.delete<Respuesta>(
      `${this.apiUrl}/${item.id_horario}`,
      { headers: this.obtenerHeaders() }
    ).subscribe({
      next: (respuesta) => {
        this.mostrarMensaje(
          respuesta.mensaje ?? 'Horario eliminado correctamente.',
          'exito'
        );
        this.listarHorarios();
      },
      error: (error) => {
        this.mostrarMensaje(
          error.error?.mensaje ??
            'No se pudo eliminar el horario. Puede tener registros relacionados.',
          'error'
        );
      },
    });
  }

  mostrarMensaje(
    mensaje: string,
    tipo: 'exito' | 'error' = 'exito'
  ): void {
    this.mensaje = mensaje;
    this.tipoMensaje = tipo;
  }

  limpiarBusqueda(): void {
    this.terminoBusqueda = '';
  }
}
