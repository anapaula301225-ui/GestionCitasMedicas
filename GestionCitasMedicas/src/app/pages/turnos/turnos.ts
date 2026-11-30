
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';

interface Turno {
  id_turno: number;
  id_cita: number;
  grupo: number;
  numero_turno: number;
  fecha_turno: string;
  posicion_cola: number | null;
  estado: string;
  fecha_hora_asignacion: string | null;
  fecha_hora_llamado: string | null;
  fecha_hora_teletriaje: string | null;
  fecha_cita: string;
  hora_cita: string;
  motivo_consulta: string | null;
  estado_cita: string;
  id_paciente: number;
  paciente: string;
  id_doctor: number;
  medico: string;
  especialidad: string;
}

@Component({
  selector: 'app-turnos',
  standalone: true,
  imports: [
    DecimalPipe,
    NgClass,
    FormsModule,
    RouterLink
  ],
  templateUrl: './turnos.html',
  styleUrl: './turnos.css'
})
export class TurnosComponent implements OnInit {

  turnos: Turno[] = [];
  turnoActual: Turno | null = null;

  cargando = true;
  error = '';

  rolUsuario = '';
  usuario: any = null;

  // ============================================================
  // REGISTRO DE ATENCIÓN MÉDICA
  // ============================================================

  mostrarFormularioAtencion = false;
  turnoSeleccionado: Turno | null = null;

  diagnostico = '';
  tratamiento = '';
  observacionesMedicas = '';

  guardandoAtencion = false;
  errorAtencion = '';

  constructor(
    private api: ApiService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarTurnos();
  }

  // ============================================================
  // CARGAR TURNOS SEGÚN EL ROL
  // ============================================================

  cargarTurnos(): void {
    this.cargando = true;
    this.error = '';

    const usuario = this.authService.obtenerUsuario();

    console.log('Usuario sesión:', usuario);

    if (!usuario) {
      this.error = 'No se encontró la sesión del usuario.';
      this.cargando = false;
      this.cdr.detectChanges();
      return;
    }

    this.usuario = usuario;

    this.rolUsuario = String(usuario.rol || '')
      .trim()
      .toUpperCase();

    console.log('Rol detectado:', this.rolUsuario);

    if (
      this.rolUsuario === 'PACIENTE' ||
      this.rolUsuario === 'CLIENTE'
    ) {
      this.cargarTurnosPaciente(usuario.id_usuario);
      return;
    }

    if (
      this.rolUsuario === 'MEDICO' ||
      this.rolUsuario === 'MÉDICO' ||
      this.rolUsuario === 'DOCTOR'
    ) {
      this.cargarTurnosMedico(usuario.id_usuario);
      return;
    }

    if (
      this.rolUsuario === 'ADMIN' ||
      this.rolUsuario === 'SUPERADMIN'
    ) {
      this.cargarTurnosAdmin();
      return;
    }

    this.error = 'El rol del usuario no tiene acceso al módulo de turnos.';
    this.cargando = false;
    this.cdr.detectChanges();
  }

  // ============================================================
  // PACIENTE
  // ============================================================

  private cargarTurnosPaciente(idUsuario: number): void {

    this.api.get(`pacientes/usuario/${idUsuario}`).subscribe({

      next: (respuesta: any) => {

        const paciente =
          respuesta?.paciente ||
          respuesta?.data ||
          respuesta;

        const idPaciente = paciente?.id_paciente;

        if (!idPaciente) {
          this.error = 'No se encontró el paciente asociado a este usuario.';
          this.finalizarCarga();
          return;
        }

        this.api.get(`turnos/paciente/${idPaciente}`).subscribe({

          next: (respuestaTurnos: any) => {

            this.turnos =
              respuestaTurnos?.turnos ||
              respuestaTurnos?.data ||
              [];

            this.ordenarTurnos();
            this.buscarTurnoActual();
            this.finalizarCarga();
          },

          error: (error) => {

            console.error('Error obteniendo turnos del paciente:', error);

            this.error =
              error?.error?.mensaje ||
              'No se pudieron cargar tus turnos.';

            this.finalizarCarga();
          }

        });
      },

      error: (error) => {

        console.error('Error obteniendo paciente:', error);

        this.error =
          error?.error?.mensaje ||
          'No se pudo obtener la información del paciente.';

        this.finalizarCarga();
      }

    });
  }

  // ============================================================
  // MÉDICO
  // ============================================================

  private cargarTurnosMedico(idUsuario: number): void {

    this.api.get(`turnos/doctor/usuario/${idUsuario}`).subscribe({

      next: (respuesta: any) => {

        this.turnos =
          respuesta?.turnos ||
          respuesta?.data ||
          [];

        this.ordenarTurnos();
        this.buscarTurnoActual();
        this.finalizarCarga();
      },

      error: (error) => {

        console.error('Error obteniendo turnos del médico:', error);

        this.error =
          error?.error?.mensaje ||
          'No se pudieron cargar los turnos del médico.';

        this.finalizarCarga();
      }

    });
  }

  // ============================================================
  // ADMIN
  // ============================================================

  private cargarTurnosAdmin(): void {

    this.api.get('turnos').subscribe({

      next: (respuesta: any) => {

        this.turnos =
          respuesta?.turnos ||
          respuesta?.data ||
          [];

        this.ordenarTurnos();
        this.buscarTurnoActual();
        this.finalizarCarga();
      },

      error: (error) => {

        console.error('Error obteniendo todos los turnos:', error);

        this.error =
          error?.error?.mensaje ||
          'No se pudieron cargar los turnos.';

        this.finalizarCarga();
      }

    });
  }

  // ============================================================
  // ORDENAR
  // ============================================================

  private ordenarTurnos(): void {

    this.turnos.sort((a, b) => {

      const fechaA =
        new Date(`${a.fecha_turno}T${a.hora_cita || '00:00:00'}`)
          .getTime();

      const fechaB =
        new Date(`${b.fecha_turno}T${b.hora_cita || '00:00:00'}`)
          .getTime();

      if (fechaA !== fechaB) {
        return fechaA - fechaB;
      }

      if (a.grupo !== b.grupo) {
        return a.grupo - b.grupo;
      }

      return a.numero_turno - b.numero_turno;
    });
  }

  // ============================================================
  // TURNO ACTUAL
  // ============================================================

  private buscarTurnoActual(): void {

    const estadosFinalizados = [
      'ATENDIDO',
      'NO_ASISTIO',
      'CANCELADO'
    ];

    this.turnoActual =
      this.turnos.find(
        turno =>
          !estadosFinalizados.includes(
            String(turno.estado).toUpperCase()
          )
      ) || null;
  }

  // ============================================================
  // CAMBIAR ESTADO
  // ============================================================

  cambiarEstado(turno: Turno, accion: string): void {

    if (
      this.rolUsuario !== 'ADMIN' &&
      this.rolUsuario !== 'SUPERADMIN' &&
      this.rolUsuario !== 'MEDICO' &&
      this.rolUsuario !== 'MÉDICO' &&
      this.rolUsuario !== 'DOCTOR'
    ) {
      return;
    }

    let endpoint = '';

    switch (accion) {

      case 'espera':
        endpoint = `turnos/${turno.id_turno}/espera`;
        break;

      case 'proximo':
        endpoint = `turnos/${turno.id_turno}/proximo`;
        break;

      case 'llamar':
        endpoint = `turnos/${turno.id_turno}/llamar`;
        break;

      case 'teletriaje':
        endpoint = `turnos/${turno.id_turno}/teletriaje`;
        break;

      case 'no-asistio':
        endpoint = `turnos/${turno.id_turno}/no-asistio`;
        break;

      case 'cancelar':
        endpoint = `turnos/${turno.id_turno}/cancelar`;
        break;

      default:
        console.error('Acción desconocida:', accion);
        return;
    }

    this.api.put(endpoint, {}).subscribe({

      next: (respuesta: any) => {

        console.log('Estado actualizado:', respuesta);
        this.cargarTurnos();
      },

      error: (error) => {

        console.error('Error cambiando estado:', error);

        alert(
          error?.error?.mensaje ||
          'No se pudo actualizar el estado del turno.'
        );
      }

    });
  }

  // ============================================================
  // ABRIR FORMULARIO DE ATENCIÓN
  // ============================================================

  abrirFormularioAtencion(turno: Turno): void {

    if (
      this.rolUsuario !== 'MEDICO' &&
      this.rolUsuario !== 'MÉDICO' &&
      this.rolUsuario !== 'DOCTOR'
    ) {
      return;
    }

    if (turno.estado !== 'EN_TELETRIAJE') {
      alert('El turno debe estar en teletriaje para registrar la atención.');
      return;
    }

    this.turnoSeleccionado = turno;

    this.diagnostico = '';
    this.tratamiento = '';
    this.observacionesMedicas = '';

    this.errorAtencion = '';
    this.mostrarFormularioAtencion = true;
  }

  // ============================================================
  // CERRAR FORMULARIO
  // ============================================================

  cerrarFormularioAtencion(): void {

    if (this.guardandoAtencion) {
      return;
    }

    this.mostrarFormularioAtencion = false;
    this.turnoSeleccionado = null;

    this.diagnostico = '';
    this.tratamiento = '';
    this.observacionesMedicas = '';

    this.errorAtencion = '';
  }

  // ============================================================
  // GUARDAR ATENCIÓN MÉDICA
  // ============================================================

  guardarAtencion(): void {

    if (!this.turnoSeleccionado) {
      this.errorAtencion = 'No se ha seleccionado ningún turno.';
      return;
    }

    const diagnostico = this.diagnostico.trim();
    const tratamiento = this.tratamiento.trim();
    const observaciones = this.observacionesMedicas.trim();

    if (!diagnostico) {
      this.errorAtencion = 'El diagnóstico es obligatorio.';
      return;
    }

    if (diagnostico.length < 2) {
      this.errorAtencion = 'El diagnóstico debe tener al menos 2 caracteres.';
      return;
    }

    if (this.turnoSeleccionado.estado !== 'EN_TELETRIAJE') {
      this.errorAtencion = 'El turno ya no se encuentra en teletriaje.';
      return;
    }

    const idTurno = this.turnoSeleccionado.id_turno;

    const datosAtencion = {
      diagnostico,
      tratamiento: tratamiento || null,
      observaciones_medicas: observaciones || null
    };

    this.guardandoAtencion = true;
    this.errorAtencion = '';

    this.api.put(
      `turnos/${idTurno}/atender`,
      datosAtencion
    ).subscribe({

      next: (respuesta: any) => {

        console.log('Atención registrada correctamente:', respuesta);

        this.guardandoAtencion = false;
        this.mostrarFormularioAtencion = false;
        this.turnoSeleccionado = null;

        this.diagnostico = '';
        this.tratamiento = '';
        this.observacionesMedicas = '';

        alert('La atención médica se registró correctamente.');

        this.cargarTurnos();
      },

      error: (error) => {

        console.error('Error registrando atención médica:', error);

        this.guardandoAtencion = false;

        this.errorAtencion =
          error?.error?.mensaje ||
          'No se pudo registrar la atención médica. Inténtalo nuevamente.';

        this.cdr.detectChanges();
      }

    });
  }

  // ============================================================
  // ESTADOS
  // ============================================================

  obtenerTextoEstado(estado: string): string {

    switch (String(estado).toUpperCase()) {

      case 'PENDIENTE': return 'Pendiente';
      case 'EN_ESPERA': return 'En espera';
      case 'PROXIMO': return 'Próximo';
      case 'LLAMANDO': return 'Llamando';
      case 'EN_TELETRIAJE': return 'En teletriaje';
      case 'ATENDIDO': return 'Atendido';
      case 'NO_ASISTIO': return 'No asistió';
      case 'CANCELADO': return 'Cancelado';

      default: return estado;
    }
  }

  obtenerIconoEstado(estado: string): string {

    switch (String(estado).toUpperCase()) {

      case 'PENDIENTE': return '⏳';
      case 'EN_ESPERA': return '🕐';
      case 'PROXIMO': return '🔜';
      case 'LLAMANDO': return '📢';
      case 'EN_TELETRIAJE': return '💻';
      case 'ATENDIDO': return '✅';
      case 'NO_ASISTIO': return '❌';
      case 'CANCELADO': return '🚫';

      default: return '📋';
    }
  }

  obtenerClaseEstado(estado: string): string {

    switch (String(estado).toUpperCase()) {

      case 'PENDIENTE': return 'estado-pendiente';
      case 'EN_ESPERA': return 'estado-espera';
      case 'PROXIMO': return 'estado-proximo';
      case 'LLAMANDO': return 'estado-llamando';
      case 'EN_TELETRIAJE': return 'estado-teletriaje';
      case 'ATENDIDO': return 'estado-atendido';
      case 'NO_ASISTIO': return 'estado-no-asistio';
      case 'CANCELADO': return 'estado-cancelado';

      default: return '';
    }
  }

  esEstadoActivo(estado: string): boolean {

    return [
      'PENDIENTE',
      'EN_ESPERA',
      'PROXIMO',
      'LLAMANDO',
      'EN_TELETRIAJE'
    ].includes(String(estado).toUpperCase());
  }

  esEstadoCompletado(estado: string): boolean {
    return String(estado).toUpperCase() === 'ATENDIDO';
  }

  esEstadoCancelado(estado: string): boolean {

    return [
      'CANCELADO',
      'NO_ASISTIO'
    ].includes(String(estado).toUpperCase());
  }

  // ============================================================
  // FECHAS
  // ============================================================

  formatearFecha(fecha: string): string {

    if (!fecha) {
      return '';
    }

    const partes = fecha.split('-');

    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }

    return fecha;
  }

  formatearHora(hora: string): string {

    if (!hora) {
      return '';
    }

    return hora.substring(0, 5);
  }

  // ============================================================
  // CARGA
  // ============================================================

  private finalizarCarga(): void {

    this.cargando = false;
    this.cdr.detectChanges();

    console.log('Carga de turnos finalizada');
  }

  // ============================================================
  // RECARGAR
  // ============================================================

  recargar(): void {
    this.cargarTurnos();
  }

  // ============================================================
  // CONTADORES
  // ============================================================

  obtenerCantidadPorEstado(estado: string): number {

    return this.turnos.filter(
      turno =>
        String(turno.estado).toUpperCase() === estado.toUpperCase()
    ).length;
  }

  obtenerCantidadActivos(): number {

    return this.turnos.filter(
      turno => this.esEstadoActivo(turno.estado)
    ).length;
  }

  obtenerCantidadAtendidos(): number {

    return this.turnos.filter(
      turno => this.esEstadoCompletado(turno.estado)
    ).length;
  }

  obtenerCantidadCancelados(): number {

    return this.turnos.filter(
      turno => this.esEstadoCancelado(turno.estado)
    ).length;
  }
}
