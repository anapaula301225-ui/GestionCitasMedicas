
import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';

import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';

interface Especialidad {
  id_especialidad: number;
  nombre: string;
  descripcion?: string | null;
  estado?: string;
}

interface Medico {
  id_doctor: number;
  id_usuario: number;
  id_especialidad: number;
  nombre?: string;
  apellido?: string;
  nombre_completo?: string;
  colegiatura?: string | null;
  experiencia_anios?: number;
  descripcion_profesional?: string | null;
  estado?: string;
}

interface Horario {
  id_horario: number;
  id_doctor: number;
  dia_semana: string;
  hora_inicio: string;
  hora_fin: string;
  duracion_cita_min: number;
}

interface Consultorio {
  id_consultorio: number;
  nombre_sala: string;
  piso: number;
  referencia?: string | null;
  estado: string;
}

interface CitaRequest {
  id_paciente: number;
  id_doctor: number;
  id_consultorio: number;
  fecha: string;
  hora: string;
  motivo_consulta: string;
  costo: number;
}

@Component({
  selector: 'app-reservar-cita',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe
  ],
  templateUrl: './reservar-cita.html',
  styleUrl: './reservar-cita.css'
})
export class ReservarCitaComponent implements OnInit {

  especialidades: Especialidad[] = [];
  medicos: Medico[] = [];
  horarios: Horario[] = [];
  consultorios: Consultorio[] = [];

  especialidadSeleccionada: number | null = null;
  medicoSeleccionado: number | null = null;
  consultorioSeleccionado: number | null = null;

  fechaSeleccionada = '';
  horaSeleccionada = '';
  motivoConsulta = '';

  pacienteId: number | null = null;

  // Costo predeterminado de una consulta médica
  costo = 50;

  cargandoEspecialidades = true;
  cargandoMedicos = false;
  cargandoHorarios = false;
  cargandoConsultorios = true;

  guardando = false;

  error = '';
  mensaje = '';

  constructor(
    private api: ApiService,
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.obtenerPaciente();
    this.cargarEspecialidades();
    this.cargarConsultorios();
  }

  obtenerPaciente(): void {
    const usuario = this.authService.obtenerUsuario();

    if (!usuario) {
      this.error = 'No se encontró una sesión activa.';
      return;
    }

    this.api.get<any>(
      `pacientes/usuario/${usuario.id_usuario}`
    ).subscribe({
      next: (respuesta) => {

        this.pacienteId =
          respuesta?.paciente?.id_paciente ?? null;

        if (!this.pacienteId) {
          this.error =
            'No se encontró un paciente asociado a tu usuario.';
        }

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          '❌ Error al obtener paciente:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudo obtener la información del paciente.';

        this.cdr.detectChanges();
      }
    });
  }

  cargarEspecialidades(): void {
    this.cargandoEspecialidades = true;

    this.api.get<any>('especialidades').subscribe({
      next: (respuesta) => {

        this.especialidades =
          Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.especialidades)
              ? respuesta.especialidades
              : Array.isArray(respuesta?.datos)
                ? respuesta.datos
                : [];

        this.cargandoEspecialidades = false;

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar especialidades:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar las especialidades.';

        this.cargandoEspecialidades = false;

        this.cdr.detectChanges();
      }
    });
  }

  seleccionarEspecialidad(): void {

    this.medicoSeleccionado = null;
    this.medicos = [];
    this.horarios = [];
    this.horaSeleccionada = '';
    this.fechaSeleccionada = '';

    if (!this.especialidadSeleccionada) {
      return;
    }

    this.cargandoMedicos = true;
    this.error = '';

    this.api.get<any>(
      `medicos/especialidad/${this.especialidadSeleccionada}`
    ).subscribe({
      next: (respuesta) => {

        this.medicos =
          Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.medicos)
              ? respuesta.medicos
              : Array.isArray(respuesta?.datos)
                ? respuesta.datos
                : [];

        this.medicos = this.medicos.filter(
          medico =>
            !medico.estado ||
            medico.estado.toLowerCase() === 'activo'
        );

        this.cargandoMedicos = false;

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar médicos:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar los médicos.';

        this.cargandoMedicos = false;

        this.cdr.detectChanges();
      }
    });
  }

  seleccionarMedico(): void {

    this.horarios = [];
    this.horaSeleccionada = '';

    if (!this.medicoSeleccionado) {
      return;
    }

    this.cargarHorarios();
  }

  cargarHorarios(): void {

    if (!this.medicoSeleccionado) {
      return;
    }

    this.cargandoHorarios = true;
    this.error = '';

    this.api.get<any>(
      `horarios/medico/${this.medicoSeleccionado}`
    ).subscribe({
      next: (respuesta) => {

        this.horarios =
          Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.horarios)
              ? respuesta.horarios
              : Array.isArray(respuesta?.datos)
                ? respuesta.datos
                : [];

        this.cargandoHorarios = false;

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar horarios:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar los horarios del médico.';

        this.cargandoHorarios = false;

        this.cdr.detectChanges();
      }
    });
  }

  cargarConsultorios(): void {

    this.cargandoConsultorios = true;

    this.api.get<any>('consultorios').subscribe({
      next: (respuesta) => {

        this.consultorios =
          Array.isArray(respuesta)
            ? respuesta
            : Array.isArray(respuesta?.consultorios)
              ? respuesta.consultorios
              : Array.isArray(respuesta?.datos)
                ? respuesta.datos
                : [];

        this.consultorios = this.consultorios.filter(
          consultorio =>
            !consultorio.estado ||
            consultorio.estado.toLowerCase() === 'disponible'
        );

        this.cargandoConsultorios = false;

        this.cdr.detectChanges();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar consultorios:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar los consultorios.';

        this.cargandoConsultorios = false;

        this.cdr.detectChanges();
      }
    });
  }

  getNombreMedico(medico: Medico): string {

    if (medico.nombre_completo) {
      return medico.nombre_completo;
    }

    const nombre = medico.nombre ?? '';
    const apellido = medico.apellido ?? '';

    const completo =
      `${nombre} ${apellido}`.trim();

    return completo ||
      `Doctor #${medico.id_doctor}`;
  }

  getHorariosDelDia(): Horario[] {

    if (!this.fechaSeleccionada) {
      return [];
    }

    const fecha = new Date(
      `${this.fechaSeleccionada}T00:00:00`
    );

    const dias = [
      'Domingo',
      'Lunes',
      'Martes',
      'Miercoles',
      'Jueves',
      'Viernes',
      'Sabado'
    ];

    const diaSemana =
      dias[fecha.getDay()];

    return this.horarios.filter(
      horario =>
        horario.dia_semana.toLowerCase() ===
        diaSemana.toLowerCase()
    );
  }

  generarHoras(): string[] {

    const horarios =
      this.getHorariosDelDia();

    if (horarios.length === 0) {
      return [];
    }

    const horas: string[] = [];

    for (const horario of horarios) {

      const inicio =
        this.convertirMinutos(
          horario.hora_inicio
        );

      const fin =
        this.convertirMinutos(
          horario.hora_fin
        );

      const duracion =
        horario.duracion_cita_min || 30;

      for (
        let minutos = inicio;
        minutos + duracion <= fin;
        minutos += duracion
      ) {

        horas.push(
          this.formatearHora(minutos)
        );
      }
    }

    return [
      ...new Set(horas)
    ].sort();
  }

  private convertirMinutos(
    hora: string
  ): number {

    const partes =
      hora.substring(0, 5).split(':');

    const horas =
      Number(partes[0]);

    const minutos =
      Number(partes[1]);

    return horas * 60 + minutos;
  }

  private formatearHora(
    minutos: number
  ): string {

    const horas =
      Math.floor(minutos / 60);

    const minutosRestantes =
      minutos % 60;

    return `${String(horas).padStart(2, '0')}:${String(
      minutosRestantes
    ).padStart(2, '0')}`;
  }

  seleccionarFecha(): void {

    this.horaSeleccionada = '';
    this.error = '';
  }

  seleccionarHora(hora: string): void {

    this.horaSeleccionada = hora;
    this.error = '';
  }

  seleccionarConsultorio(id: number): void {

    this.consultorioSeleccionado = id;
    this.error = '';
  }

  formularioCompleto(): boolean {

    return !!(
      this.pacienteId &&
      this.especialidadSeleccionada &&
      this.medicoSeleccionado &&
      this.consultorioSeleccionado &&
      this.fechaSeleccionada &&
      this.horaSeleccionada
    );
  }

  reservarCita(): void {

    this.error = '';
    this.mensaje = '';

    if (!this.pacienteId) {

      this.error =
        'No se encontró el paciente asociado a tu cuenta.';

      return;
    }

    if (!this.medicoSeleccionado) {

      this.error =
        'Selecciona un médico.';

      return;
    }

    if (!this.consultorioSeleccionado) {

      this.error =
        'Selecciona un consultorio.';

      return;
    }

    if (!this.fechaSeleccionada) {

      this.error =
        'Selecciona una fecha.';

      return;
    }

    if (!this.horaSeleccionada) {

      this.error =
        'Selecciona una hora.';

      return;
    }

    if (!this.motivoConsulta.trim()) {

      this.error =
        'Ingresa el motivo de la consulta.';

      return;
    }

    const datos: CitaRequest = {

      id_paciente:
        this.pacienteId,

      id_doctor:
        this.medicoSeleccionado,

      id_consultorio:
        this.consultorioSeleccionado,

      fecha:
        this.fechaSeleccionada,

      hora:
        `${this.horaSeleccionada}:00`,

      motivo_consulta:
        this.motivoConsulta.trim(),

      costo:
        this.costo
    };

    console.log(
      '📅 Datos de la cita:',
      datos
    );

    this.guardando = true;

    this.api.post<any>(
      'citas',
      datos
    ).subscribe({

      next: (respuesta) => {

        console.log(
          '✅ Cita registrada:',
          respuesta
        );

        this.guardando = false;

        this.mensaje =
          respuesta?.mensaje ??
          'La cita fue reservada correctamente.';

        this.cdr.detectChanges();

        setTimeout(() => {

          this.router.navigate(
            ['/citas']
          );

        }, 1200);
      },

      error: (error) => {

        console.error(
          '❌ Error completo al reservar:',
          error
        );

        console.error(
          '📩 Respuesta del backend:',
          error?.error
        );

        console.error(
          '💬 Mensaje del backend:',
          error?.error?.mensaje
        );

        this.guardando = false;

        this.error =
          error?.error?.mensaje ??
          'No se pudo reservar la cita.';

        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {

    this.router.navigate(
      ['/citas']
    );
  }

  get fechaMinima(): string {

    const hoy = new Date();

    const year =
      hoy.getFullYear();

    const month =
      String(
        hoy.getMonth() + 1
      ).padStart(2, '0');

    const day =
      String(
        hoy.getDate()
      ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  formatearFecha(
    fecha: string
  ): string {

    if (!fecha) {
      return '';
    }

    const partes =
      fecha.split('-');

    if (partes.length !== 3) {
      return fecha;
    }

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
}

