
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Notificacion {
  id_notificacion: number;
  id_usuario: number;
  usuario?: string | null;
  id_cita: number | null;
  mensaje: string;
  fecha_envio: string;
  leido: number | boolean;
}

interface RespuestaNotificaciones {
  estado: string;
  cantidad?: number;
  notificaciones?: Notificacion[];
  notificacion?: Notificacion;
  mensaje?: string;
  id_notificacion?: number;
}

@Component({
  selector: 'app-notificaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notificaciones.html',
  styleUrl: './notificaciones.css'
})
export class NotificacionesComponent implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/notificaciones`;

  notificaciones: Notificacion[] = [];

  cargando = false;
  guardando = false;

  mensajeAlerta = '';
  tipoAlerta: 'exito' | 'error' = 'exito';

  terminoBusqueda = '';
  filtroEstado = 'todas';

  mostrandoFormulario = false;
  modoEdicion = false;
  idEdicion: number | null = null;

  mostrandoDetalle = false;
  notificacionSeleccionada: Notificacion | null = null;

  formulario = {
    id_usuario: '',
    id_cita: '',
    mensaje: '',
    leido: 0
  };

  ngOnInit(): void {
    this.listarNotificaciones();
  }

  listarNotificaciones(): void {
    this.cargando = true;
    this.mensajeAlerta = '';

    this.http.get<RespuestaNotificaciones>(this.apiUrl).subscribe({
      next: (respuesta) => {
        this.notificaciones = (respuesta.notificaciones ?? []).filter(
          (item): item is Notificacion => item !== null && !!item
        );

        this.cargando = false;
      },
      error: (error) => {
        console.error('Error al cargar notificaciones:', error);
        this.cargando = false;

        this.mostrarAlerta(
          error.status === 401 || error.status === 403
            ? 'No tienes autorización para consultar las notificaciones.'
            : 'No se pudieron cargar las notificaciones. Verifica el servidor y tu sesión.',
          'error'
        );
      }
    });
  }

  get notificacionesFiltradas(): Notificacion[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();

    return this.notificaciones.filter((item) => {
      const coincideTexto =
        !termino ||
        String(item.id_notificacion).includes(termino) ||
        String(item.id_usuario).includes(termino) ||
        String(item.id_cita ?? '').includes(termino) ||
        (item.usuario ?? '').toLowerCase().includes(termino) ||
        (item.mensaje ?? '').toLowerCase().includes(termino);

      const leida = this.estaLeida(item);

      const coincideEstado =
        this.filtroEstado === 'todas' ||
        (this.filtroEstado === 'leidas' && leida) ||
        (this.filtroEstado === 'no-leidas' && !leida);

      return coincideTexto && coincideEstado;
    });
  }

  get totalNotificaciones(): number {
    return this.notificaciones.length;
  }

  get totalLeidas(): number {
    return this.notificaciones.filter(
      (item) => this.estaLeida(item)
    ).length;
  }

  get totalNoLeidas(): number {
    return this.notificaciones.filter(
      (item) => !this.estaLeida(item)
    ).length;
  }

  get totalConCita(): number {
    return this.notificaciones.filter(
      (item) => item.id_cita !== null
    ).length;
  }

  estaLeida(item: Notificacion): boolean {
    return item.leido === true || Number(item.leido) === 1;
  }

  abrirFormulario(): void {
    this.limpiarFormulario();
    this.mostrandoFormulario = true;
    this.modoEdicion = false;
    this.idEdicion = null;
  }

  editarNotificacion(item: Notificacion | null | undefined): void {
    if (!item) {
      console.error(
        'No se recibió una notificación válida para editar.'
      );

      this.mostrarAlerta(
        'No se pudo abrir la notificación. Actualiza la lista e inténtalo nuevamente.',
        'error'
      );

      return;
    }

    if (
      !Number.isInteger(Number(item.id_notificacion)) ||
      Number(item.id_notificacion) <= 0 ||
      !Number.isInteger(Number(item.id_usuario)) ||
      Number(item.id_usuario) <= 0
    ) {
      console.error('Notificación incompleta:', item);

      this.mostrarAlerta(
        'La notificación no contiene los datos necesarios para editarla.',
        'error'
      );

      return;
    }

    this.formulario = {
      id_usuario: String(item.id_usuario),
      id_cita: item.id_cita === null
        ? ''
        : String(item.id_cita),
      mensaje: item.mensaje ?? '',
      leido: this.estaLeida(item) ? 1 : 0
    };

    this.idEdicion = item.id_notificacion;
    this.modoEdicion = true;
    this.mostrandoFormulario = true;
    this.mensajeAlerta = '';
  }

  /**
   * Edita la notificación desde el modal de detalle.
   * Conserva una referencia antes de cerrar el modal.
   */
  editarDesdeDetalle(): void {
    const notificacion = this.notificacionSeleccionada;

    if (!notificacion) {
      this.mostrarAlerta(
        'No se encontró la notificación seleccionada.',
        'error'
      );

      return;
    }

    this.cerrarDetalle();
    this.editarNotificacion(notificacion);
  }

  cerrarFormulario(): void {
    if (this.guardando) {
      return;
    }

    this.mostrandoFormulario = false;
    this.limpiarFormulario();

    this.modoEdicion = false;
    this.idEdicion = null;
  }

  limpiarFormulario(): void {
    this.formulario = {
      id_usuario: '',
      id_cita: '',
      mensaje: '',
      leido: 0
    };
  }

  guardarNotificacion(): void {
    const usuarioId = Number(this.formulario.id_usuario);

    // Convertir el ID de cita a texto antes de validarlo.
    const citaTexto = String(
      this.formulario.id_cita ?? ''
    ).trim();

    const citaId = citaTexto === ''
      ? null
      : Number(citaTexto);

    const texto = String(
      this.formulario.mensaje ?? ''
    ).trim();

    // Validar usuario.
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      this.mostrarAlerta(
        'Ingresa un ID de usuario válido.',
        'error'
      );

      return;
    }

    // Validar cita solamente si se ingresó un ID.
    if (
      citaId !== null &&
      (!Number.isInteger(citaId) || citaId <= 0)
    ) {
      this.mostrarAlerta(
        'El ID de cita debe ser un número entero mayor que cero.',
        'error'
      );

      return;
    }

    // Validar mensaje.
    if (texto.length < 2) {
      this.mostrarAlerta(
        'El mensaje debe tener al menos 2 caracteres.',
        'error'
      );

      return;
    }

    if (texto.length > 1000) {
      this.mostrarAlerta(
        'El mensaje no puede superar los 1000 caracteres.',
        'error'
      );

      return;
    }

    // Validar identificador cuando se está editando.
    if (
      this.modoEdicion &&
      (
        this.idEdicion === null ||
        !Number.isInteger(Number(this.idEdicion)) ||
        Number(this.idEdicion) <= 0
      )
    ) {
      this.mostrarAlerta(
        'No se identificó la notificación que deseas actualizar.',
        'error'
      );

      return;
    }

    const datos = {
      id_usuario: usuarioId,
      id_cita: citaId,
      mensaje: texto,
      leido: Number(this.formulario.leido) === 1 ? 1 : 0
    };

    const esEdicion = this.modoEdicion;

    this.guardando = true;
    this.mensajeAlerta = '';

    const peticion = esEdicion
      ? this.http.put<RespuestaNotificaciones>(
          `${this.apiUrl}/${this.idEdicion}`,
          datos
        )
      : this.http.post<RespuestaNotificaciones>(
          this.apiUrl,
          datos
        );

    peticion.subscribe({
      next: (respuesta) => {
        this.guardando = false;
        this.mostrandoFormulario = false;

        this.limpiarFormulario();
        this.modoEdicion = false;
        this.idEdicion = null;

        this.mostrarAlerta(
          respuesta.mensaje ??
            (esEdicion
              ? 'Notificación actualizada correctamente.'
              : 'Notificación creada correctamente.'),
          'exito'
        );

        this.listarNotificaciones();
      },

      error: (error) => {
        console.error(
          'Error al guardar notificación:',
          error
        );

        this.guardando = false;

        this.mostrarAlerta(
          error.error?.mensaje ??
            'No se pudo guardar la notificación.',
          'error'
        );
      }
    });
  }

  cambiarLectura(item: Notificacion): void {
    if (!item) {
      return;
    }

    const accion = this.estaLeida(item)
      ? 'no-leida'
      : 'leida';

    const mensajeExito = accion === 'leida'
      ? 'Notificación marcada como leída.'
      : 'Notificación marcada como no leída.';

    this.http.put<RespuestaNotificaciones>(
      `${this.apiUrl}/${item.id_notificacion}/${accion}`,
      {}
    ).subscribe({
      next: (respuesta) => {
        item.leido = accion === 'leida' ? 1 : 0;

        this.mostrarAlerta(
          respuesta.mensaje ?? mensajeExito,
          'exito'
        );
      },

      error: (error) => {
        console.error(
          'Error al cambiar lectura:',
          error
        );

        this.mostrarAlerta(
          error.error?.mensaje ??
            'No se pudo actualizar el estado de lectura.',
          'error'
        );
      }
    });
  }

  eliminarNotificacion(item: Notificacion): void {
    if (!item) {
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas eliminar la notificación #${item.id_notificacion}? Esta acción no se puede deshacer.`
    );

    if (!confirmar) {
      return;
    }

    this.http.delete<RespuestaNotificaciones>(
      `${this.apiUrl}/${item.id_notificacion}`
    ).subscribe({
      next: (respuesta) => {
        this.notificaciones = this.notificaciones.filter(
          (n) => n.id_notificacion !== item.id_notificacion
        );

        if (
          this.notificacionSeleccionada?.id_notificacion ===
          item.id_notificacion
        ) {
          this.cerrarDetalle();
        }

        this.mostrarAlerta(
          respuesta.mensaje ??
            'Notificación eliminada correctamente.',
          'exito'
        );
      },

      error: (error) => {
        console.error(
          'Error al eliminar notificación:',
          error
        );

        this.mostrarAlerta(
          error.error?.mensaje ??
            'No se pudo eliminar la notificación.',
          'error'
        );
      }
    });
  }

  verDetalle(item: Notificacion): void {
    if (!item) {
      return;
    }

    this.notificacionSeleccionada = item;
    this.mostrandoDetalle = true;
  }

  cerrarDetalle(): void {
    this.mostrandoDetalle = false;
    this.notificacionSeleccionada = null;
  }

  limpiarFiltros(): void {
    this.terminoBusqueda = '';
    this.filtroEstado = 'todas';
  }

  nombreUsuario(item: Notificacion): string {
    return item.usuario?.trim() ||
      `Usuario #${item.id_usuario}`;
  }

  formatearFecha(
    fecha: string | null | undefined
  ): string {
    if (!fecha) {
      return 'Fecha no disponible';
    }

    const fechaNormalizada = fecha.includes('T')
      ? fecha
      : fecha.replace(' ', 'T');

    const valor = new Date(fechaNormalizada);

    if (Number.isNaN(valor.getTime())) {
      return fecha;
    }

    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(valor);
  }

  private mostrarAlerta(
    texto: string,
    tipo: 'exito' | 'error'
  ): void {
    this.mensajeAlerta = texto;
    this.tipoAlerta = tipo;
  }
}
