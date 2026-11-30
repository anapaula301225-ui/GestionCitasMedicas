
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

interface UsuarioLog {
  id_log: number;
  id_usuario: number;
  usuario: string;
  fecha_hora: string;
  accion: string;
  dispositivo: string | null;
  ip: string | null;
  navegador: string | null;
}

@Component({
  selector: 'app-usuario-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuario-logs.html',
  styleUrl: './usuario-logs.css'
})
export class UsuarioLogsComponent implements OnInit {
private readonly apiUrl = `${environment.apiUrl}/logs`;
  logs: UsuarioLog[] = [];
  cargando = false;
  mensajeAlerta = '';
  tipoAlerta: 'exito' | 'error' = 'exito';

  terminoBusqueda = '';
  filtroAccion = '';
  filtroUsuario = '';
  fechaDesde = '';
  fechaHasta = '';

  mostrandoDetalle = false;
  logSeleccionado: UsuarioLog | null = null;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.listarLogs();
  }

  get logsFiltrados(): UsuarioLog[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();
    const usuario = this.filtroUsuario.trim().toLowerCase();

    return this.logs.filter((log) => {
      const coincideBusqueda =
        !termino ||
        String(log.id_log).includes(termino) ||
        String(log.id_usuario).includes(termino) ||
        (log.usuario || '').toLowerCase().includes(termino) ||
        (log.accion || '').toLowerCase().includes(termino) ||
        (log.ip || '').toLowerCase().includes(termino) ||
        (log.dispositivo || '').toLowerCase().includes(termino) ||
        (log.navegador || '').toLowerCase().includes(termino);

      const coincideAccion =
        !this.filtroAccion || log.accion === this.filtroAccion;

      const coincideUsuario =
        !usuario ||
        String(log.id_usuario).includes(usuario) ||
        (log.usuario || '').toLowerCase().includes(usuario);

      const fecha = this.obtenerFechaComparable(log.fecha_hora);

      const coincideDesde =
        !this.fechaDesde || (!!fecha && fecha >= this.fechaDesde);

      const coincideHasta =
        !this.fechaHasta || (!!fecha && fecha <= this.fechaHasta);

      return coincideBusqueda &&
        coincideAccion &&
        coincideUsuario &&
        coincideDesde &&
        coincideHasta;
    });
  }

  get totalLogs(): number {
    return this.logs.length;
  }

  get totalUsuarios(): number {
    return new Set(this.logs.map(log => log.id_usuario)).size;
  }

  get totalAcciones(): number {
    return new Set(this.logs.map(log => log.accion)).size;
  }

  get accionesDisponibles(): string[] {
    return [...new Set(
      this.logs
        .map(log => log.accion)
        .filter(accion => !!accion)
    )].sort((a, b) => a.localeCompare(b));
  }

  listarLogs(): void {
    this.cargando = true;
    this.mensajeAlerta = '';

    this.http.get<{
      estado: string;
      cantidad: number;
      logs: UsuarioLog[];
    }>(this.apiUrl).subscribe({
      next: (respuesta) => {
        this.logs = (respuesta.logs || []).map(log => ({
          ...log,
          id_log: Number(log.id_log),
          id_usuario: Number(log.id_usuario),
          usuario: log.usuario || `Usuario #${log.id_usuario}`,
          dispositivo: log.dispositivo ?? null,
          ip: log.ip ?? null,
          navegador: log.navegador ?? null
        }));

        this.cargando = false;
      },
      error: (error) => {
        console.error('Error al cargar los logs:', error);
        this.logs = [];
        this.cargando = false;
        this.mostrarAlerta(
          'No se pudieron cargar los registros. Verifica el servidor y tu sesión.',
          'error'
        );
      }
    });
  }

  limpiarFiltros(): void {
    this.terminoBusqueda = '';
    this.filtroAccion = '';
    this.filtroUsuario = '';
    this.fechaDesde = '';
    this.fechaHasta = '';
  }

  verDetalle(log: UsuarioLog): void {
    this.logSeleccionado = log;
    this.mostrandoDetalle = true;
  }

  cerrarDetalle(): void {
    this.mostrandoDetalle = false;
    this.logSeleccionado = null;
  }

  formatearFecha(fecha: string | null | undefined): string {
    if (!fecha) {
      return 'Sin fecha';
    }

    // Interpreta correctamente las fechas MySQL habituales:
    // YYYY-MM-DD HH:mm:ss
    const normalizada = fecha.includes('T')
      ? fecha
      : fecha.replace(' ', 'T');

    const valor = new Date(normalizada);

    if (Number.isNaN(valor.getTime())) {
      return fecha;
    }

    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(valor);
  }

  obtenerIniciales(nombre: string): string {
    return (nombre || 'Usuario')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(parte => parte.charAt(0).toUpperCase())
      .join('');
  }

  obtenerFechaComparable(fecha: string): string {
    if (!fecha) {
      return '';
    }

    const valor = fecha.includes('T')
      ? fecha
      : fecha.replace(' ', 'T');

    const date = new Date(valor);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const anio = date.getFullYear();
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const dia = String(date.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  mostrarAlerta(
    mensaje: string,
    tipo: 'exito' | 'error'
  ): void {
    this.mensajeAlerta = mensaje;
    this.tipoAlerta = tipo;
  }

  cerrarAlerta(): void {
    this.mensajeAlerta = '';
  }
}
