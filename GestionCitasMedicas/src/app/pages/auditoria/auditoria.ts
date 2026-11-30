
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Auditoria {
  id_auditoria: number;
  id_cita: number;
  estado_anterior: string | null;
  estado_nuevo: string | null;
  fecha_cambio: string;
  id_usuario_cambio: number | null;
  usuario_cambio: string | null;
}

interface RespuestaAuditoria {
  estado: string;
  cantidad?: number;
  auditorias?: Auditoria[];
  auditoria?: Auditoria;
  mensaje?: string;
}

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.css'
})
export class AuditoriaComponent implements OnInit {
  private http = inject(HttpClient);

private readonly apiUrl = `${environment.apiUrl}/auditoria`;
  auditorias: Auditoria[] = [];
  cargando = false;
  mensaje = '';
  tipoMensaje: 'exito' | 'error' = 'error';

  terminoBusqueda = '';
  filtroCita = '';
  filtroUsuario = '';
  fechaDesde = '';
  fechaHasta = '';

  auditoriaSeleccionada: Auditoria | null = null;
  mostrandoDetalle = false;

  ngOnInit(): void {
    this.listarAuditorias();
  }

  listarAuditorias(): void {
    this.cargando = true;
    this.mensaje = '';

    this.http.get<RespuestaAuditoria>(this.apiUrl).subscribe({
      next: (respuesta) => {
        this.auditorias = respuesta.auditorias ?? [];
        this.cargando = false;
      },
      error: (error) => {
        console.error('Error al cargar auditorías:', error);
        this.mensaje =
          error.status === 401 || error.status === 403
            ? 'No tienes autorización para consultar la auditoría. Verifica tu sesión.'
            : 'No se pudo cargar el historial de auditoría. Verifica que el servidor esté funcionando.';
        this.tipoMensaje = 'error';
        this.cargando = false;
      }
    });
  }

  get auditoriasFiltradas(): Auditoria[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();

    return this.auditorias.filter((item) => {
      const usuario = item.usuario_cambio ?? '';
      const anterior = item.estado_anterior ?? '';
      const nuevo = item.estado_nuevo ?? '';

      const coincideTexto =
        !termino ||
        String(item.id_auditoria).includes(termino) ||
        String(item.id_cita).includes(termino) ||
        usuario.toLowerCase().includes(termino) ||
        anterior.toLowerCase().includes(termino) ||
        nuevo.toLowerCase().includes(termino);

      const coincideCita =
        !this.filtroCita ||
        String(item.id_cita) === this.filtroCita.trim();

      const coincideUsuario =
        !this.filtroUsuario ||
        String(item.id_usuario_cambio ?? '') === this.filtroUsuario;

      const fecha = this.fechaComparable(item.fecha_cambio);

      const coincideDesde =
        !this.fechaDesde || fecha >= this.fechaDesde;

      const coincideHasta =
        !this.fechaHasta || fecha <= this.fechaHasta;

      return (
        coincideTexto &&
        coincideCita &&
        coincideUsuario &&
        coincideDesde &&
        coincideHasta
      );
    });
  }

  get totalAuditorias(): number {
    return this.auditorias.length;
  }

  get auditoriasHoy(): number {
    const hoy = this.fechaActual();

    return this.auditorias.filter(
      (item) => this.fechaComparable(item.fecha_cambio) === hoy
    ).length;
  }

  get totalUsuarios(): number {
    return new Set(
      this.auditorias
        .map((item) => item.id_usuario_cambio)
        .filter((id): id is number => id !== null)
    ).size;
  }

  get totalCitasAfectadas(): number {
    return new Set(this.auditorias.map((item) => item.id_cita)).size;
  }

  verDetalle(item: Auditoria): void {
    this.auditoriaSeleccionada = item;
    this.mostrandoDetalle = true;
  }

  cerrarDetalle(): void {
    this.mostrandoDetalle = false;
    this.auditoriaSeleccionada = null;
  }

  limpiarFiltros(): void {
    this.terminoBusqueda = '';
    this.filtroCita = '';
    this.filtroUsuario = '';
    this.fechaDesde = '';
    this.fechaHasta = '';
  }

  obtenerNombreUsuario(item: Auditoria): string {
    return item.usuario_cambio?.trim() ||
      (item.id_usuario_cambio !== null
        ? `Usuario #${item.id_usuario_cambio}`
        : 'Usuario no disponible');
  }

  obtenerEstado(estado: string | null): string {
    if (!estado || !estado.trim()) {
      return 'Sin registro';
    }

    return estado.replace(/_/g, ' ');
  }

  claseEstado(estado: string | null): string {
    if (!estado) {
      return 'estado-neutro';
    }

    const normalizado = estado.toLowerCase();

    if (normalizado.includes('confirm')) {
      return 'estado-confirmado';
    }

    if (normalizado.includes('pendient')) {
      return 'estado-pendiente';
    }

    if (normalizado.includes('cancel')) {
      return 'estado-cancelado';
    }

    if (normalizado.includes('pagad')) {
      return 'estado-pagado';
    }

    if (normalizado.includes('atendid') || normalizado.includes('complet')) {
      return 'estado-completado';
    }

    if (normalizado.includes('no_asistio') || normalizado.includes('no asistio')) {
      return 'estado-cancelado';
    }

    return 'estado-neutro';
  }

  formatearFecha(fecha: string | null | undefined): string {
    if (!fecha) {
      return 'Fecha no disponible';
    }

    const valor = new Date(fecha);

    if (Number.isNaN(valor.getTime())) {
      return fecha;
    }

    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(valor);
  }

  private fechaComparable(fecha: string | null | undefined): string {
    if (!fecha) {
      return '';
    }

    // Maneja tanto fechas ISO como fechas SQL tipo "YYYY-MM-DD HH:mm:ss".
    return fecha.substring(0, 10);
  }

  private fechaActual(): string {
    const ahora = new Date();
    const anio = ahora.getFullYear();
    const mes = String(ahora.getMonth() + 1).padStart(2, '0');
    const dia = String(ahora.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }
}
