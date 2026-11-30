
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService, Usuario } from '../../core/services/auth';
import { ApiService } from '../../core/services/api';

interface CitaDoctor {
  id_cita: number;
  id_paciente: number;
  paciente: string;
  dni_paciente: string;
  id_doctor: number;
  medico: string;
  dni_medico: string;
  id_consultorio: number;
  nombre_sala: string;
  fecha: string;
  hora: string;
  motivo_consulta: string;
  costo: number;
  estado_cita: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit {
  usuario: Usuario | null = null;
  citasDoctor: CitaDoctor[] = [];

  cargandoCitas = false;
  errorCitas = '';

  constructor(
    private authService: AuthService,
    private apiService: ApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.usuario = this.authService.obtenerUsuario();

    console.log('[Dashboard] Usuario:', this.usuario);
    console.log('[Dashboard] Rol:', this.usuario?.rol);
    console.log('[Dashboard] Es administrador:', this.esAdmin);
    console.log('[Dashboard] Es paciente:', this.esPaciente);
    console.log('[Dashboard] Es médico:', this.esDoctor);

    if (this.esDoctor && this.usuario) {
      this.cargarCitasDoctor();
    }
  }

  private normalizarRol(rol: string | undefined): string {
    return (rol ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  get esAdmin(): boolean {
    return this.normalizarRol(this.usuario?.rol) === 'admin';
  }

  get esPaciente(): boolean {
    return this.normalizarRol(this.usuario?.rol) === 'paciente';
  }

  get esDoctor(): boolean {
    const rol = this.normalizarRol(this.usuario?.rol);
    return rol === 'doctor' || rol === 'medico';
  }

  get nombreCompleto(): string {
    if (!this.usuario) {
      return 'Usuario';
    }

    return `${this.usuario.nombre} ${this.usuario.apellido}`;
  }

  get nombreRol(): string {
    if (this.esAdmin) {
      return 'Administrador';
    }

    if (this.esDoctor) {
      return 'Médico';
    }

    if (this.esPaciente) {
      return 'Paciente';
    }

    return this.usuario?.rol || 'Usuario';
  }

  cargarCitasDoctor(): void {
    if (!this.usuario) {
      this.errorCitas = 'No se pudo identificar al usuario.';
      return;
    }

    this.cargandoCitas = true;
    this.errorCitas = '';

    this.apiService
      .get<any>(`citas/doctor/usuario/${this.usuario.id_usuario}`)
      .pipe(
        finalize(() => {
          this.cargandoCitas = false;
        })
      )
      .subscribe({
        next: (respuesta) => {
          console.log('[Dashboard] Respuesta de citas:', respuesta);

          if (Array.isArray(respuesta)) {
            this.citasDoctor = respuesta;
          } else if (Array.isArray(respuesta?.citas)) {
            this.citasDoctor = respuesta.citas;
          } else {
            this.citasDoctor = [];
            console.warn(
              '[Dashboard] La respuesta no contiene un arreglo de citas.',
              respuesta
            );
          }
        },
        error: (error) => {
          console.error(
            '[Dashboard] Error al cargar citas:',
            error
          );

          this.errorCitas =
            error?.error?.mensaje ||
            error?.error?.message ||
            'No se pudieron cargar las citas del médico.';
        }
      });
  }

  get citasHoy(): CitaDoctor[] {
    const hoy = this.obtenerFechaActual();

    return this.citasDoctor.filter(
      cita => this.formatearFecha(cita.fecha) === hoy
    );
  }

  get cantidadCitasHoy(): number {
    return this.citasHoy.length;
  }

  get cantidadProximasCitas(): number {
    const hoy = this.obtenerFechaActual();

    return this.citasDoctor.filter(cita => {
      const fecha = this.formatearFecha(cita.fecha);
      const estado = this.normalizarRol(cita.estado_cita);

      return (
        fecha >= hoy &&
        estado !== 'cancelada' &&
        estado !== 'no_asistio'
      );
    }).length;
  }

  get cantidadPendientes(): number {
    return this.citasDoctor.filter(
      cita => this.normalizarRol(cita.estado_cita) === 'pendiente'
    ).length;
  }

  get cantidadAtendidas(): number {
    return this.citasDoctor.filter(
      cita => this.normalizarRol(cita.estado_cita) === 'atendida'
    ).length;
  }

  get proximasCitas(): CitaDoctor[] {
    const hoy = this.obtenerFechaActual();

    return this.citasDoctor
      .filter(cita => {
        const fecha = this.formatearFecha(cita.fecha);
        const estado = this.normalizarRol(cita.estado_cita);

        return (
          fecha >= hoy &&
          estado !== 'cancelada' &&
          estado !== 'no_asistio'
        );
      })
      .sort((a, b) => {
        const fechaA = `${this.formatearFecha(a.fecha)} ${a.hora}`;
        const fechaB = `${this.formatearFecha(b.fecha)} ${b.hora}`;

        return fechaA.localeCompare(fechaB);
      })
      .slice(0, 5);
  }

  irACitas(): void {
    this.router.navigate(['/citas']);
  }

  irAReservarCita(): void {
    this.router.navigate(['/reservar-cita']);
  }

  irAPagos(): void {
    this.router.navigate(['/pagos']);
  }

    irANotificaciones(): void {
    this.router.navigate(['/mis-notificaciones']);
  }

  irAUsuarios(): void {
    this.router.navigate(['/usuarios']);
  }

  irAMedicos(): void {
    this.router.navigate(['/medicos']);
  }

  irAEspecialidades(): void {
    this.router.navigate(['/especialidades']);
  }

  irAHorarios(): void {
    this.router.navigate(['/horarios']);
  }

  irAPerfil(): void {
    this.router.navigate(['/perfil']);
  }

  cerrarSesion(): void {
    this.authService.cerrarSesion();
    this.router.navigate(['/login']);
  }

  private obtenerFechaActual(): string {
    const fecha = new Date();
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  private formatearFecha(fecha: string): string {
    if (!fecha) {
      return '';
    }

    if (fecha.includes('T')) {
      return fecha.split('T')[0];
    }

    return fecha.substring(0, 10);
  }

  obtenerFechaVisual(fecha: string): string {
    if (!fecha) {
      return '';
    }

    const fechaLimpia = this.formatearFecha(fecha);
    const partes = fechaLimpia.split('-');

    if (partes.length !== 3) {
      return fecha;
    }

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  obtenerEstadoClase(estado: string): string {
    switch (this.normalizarRol(estado)) {
      case 'pendiente':
        return 'status-pending';
      case 'confirmada':
        return 'status-confirmed';
      case 'pagada':
        return 'status-paid';
      case 'atendida':
        return 'status-attended';
      case 'cancelada':
        return 'status-cancelled';
      case 'no_asistio':
        return 'status-noshow';
      default:
        return '';
    }
  }
}
