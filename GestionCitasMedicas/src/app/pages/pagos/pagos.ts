
import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  ChangeDetectorRef
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs/operators';

import {
  Pago,
  PagoService,
  RegistrarPagoRequest
} from '../../core/services/pago.service';

@Component({
  selector: 'app-pagos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pagos.html',
  styleUrl: './pagos.css'
})
export class PagosComponent implements OnInit {

  pagos: Pago[] = [];
  rolUsuario = '';

  cargando = false;
  procesandoPago = false;

  mensajeExito = '';
  mensajeError = '';

  mostrarFormulario = false;

  idCitaSeleccionada: number | null = null;
  monto = 0;

  metodoPago = 'Yape';
  codigoOperacion = '';
  comprobanteUrl = '';

  pagoEnReintento: Pago | null = null;

  constructor(
    private pagoService: PagoService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.obtenerRol();
    this.cargarPagos();
  }

  // ============================================================
  // OBTENER ROL DEL USUARIO
  // ============================================================

  obtenerRol(): void {
    try {
      const usuarioGuardado = localStorage.getItem('usuario');

      if (!usuarioGuardado) {
        this.rolUsuario = '';
        console.warn('No se encontró el usuario en localStorage.');
        return;
      }

      const usuario = JSON.parse(usuarioGuardado);

      this.rolUsuario = String(
        usuario.rol ||
        usuario.tipo_usuario ||
        usuario.nombre_rol ||
        usuario.usuario?.rol ||
        usuario.usuario?.tipo_usuario ||
        ''
      ).toUpperCase().trim();

      console.log('Rol del usuario:', this.rolUsuario);

    } catch (error) {
      console.error('Error al obtener el usuario:', error);
      this.rolUsuario = '';
    }
  }

  // ============================================================
  // CARGAR PAGOS Y CITAS PENDIENTES
  // ============================================================

  cargarPagos(): void {

    this.cargando = true;
    this.mensajeError = '';

    this.cdr.detectChanges();

    console.log('Iniciando carga de pagos...');
    console.log('Rol detectado:', this.rolUsuario);

    const peticion = this.esAdmin()
      ? this.pagoService.listarPagos()
      : this.pagoService.listarMisPagos();

    peticion
      .pipe(
        timeout(15000),
        finalize(() => {
          this.cargando = false;

          console.log('Finalizó la carga de pagos.');
          console.log('Estado cargando:', this.cargando);
          console.log('Cantidad de pagos:', this.pagos.length);

          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (respuesta) => {

          console.log('Respuesta del servidor:', respuesta);

          if (respuesta?.estado !== 'OK') {
            this.pagos = [];

            this.mensajeError =
              respuesta?.mensaje ||
              'No se pudieron cargar los pagos.';

            return;
          }

          const lista = Array.isArray(respuesta.pagos)
            ? respuesta.pagos
            : [];

          this.pagos = lista.map(pago => ({
            ...pago,

            id_pago: pago.id_pago == null
              ? null
              : Number(pago.id_pago),

            id_cita: Number(pago.id_cita),

            monto: Number(pago.monto),

            estado_pago: pago.estado_pago || 'Pendiente',

            estado_cita: pago.estado_cita || ''
          }));

          console.log('Pagos cargados:', this.pagos);
          console.log('Cantidad:', this.pagos.length);
        },

        error: (error) => {

          console.error('Error al cargar pagos:', error);

          this.pagos = [];

          if (error.name === 'TimeoutError') {
            this.mensajeError =
              'El servidor está tardando demasiado en responder. Verifica que el backend esté funcionando e intenta nuevamente.';
          } else {
            this.mensajeError =
              error.error?.mensaje ||
              error.message ||
              'No se pudieron cargar los pagos. Verifica tu sesión e intenta nuevamente.';
          }
        }
      });
  }

  // ============================================================
  // REGISTRAR PAGO DE UNA CITA CONFIRMADA SIN PAGO
  // ============================================================

  puedeRegistrarPago(pago: Pago): boolean {
    return (
      this.esPaciente() &&
      pago.id_pago === null &&
      pago.estado_cita === 'Confirmada'
    );
  }

  abrirFormulario(idCita: number, montoCita: number): void {

    if (!this.esPaciente()) {
      this.mensajeError =
        'Solamente los pacientes pueden registrar pagos.';
      return;
    }

    if (
      !idCita ||
      !Number.isFinite(Number(montoCita)) ||
      Number(montoCita) <= 0
    ) {
      this.mensajeError = 'Los datos de la cita no son válidos.';
      return;
    }

    this.limpiarMensajes();

    this.idCitaSeleccionada = Number(idCita);
    this.monto = Number(montoCita);

    this.metodoPago = 'Yape';
    this.codigoOperacion = '';
    this.comprobanteUrl = '';

    this.pagoEnReintento = null;
    this.mostrarFormulario = true;
  }

  // ============================================================
  // REINTENTAR PAGO RECHAZADO
  // ============================================================

  reintentarPago(pago: Pago): void {

    if (!this.esPaciente()) {
      this.mensajeError =
        'No tienes permisos para reintentar pagos.';
      return;
    }

    if (pago.estado_pago !== 'Rechazado') {
      this.mensajeError =
        'Solamente puedes reintentar pagos rechazados.';
      return;
    }

    this.limpiarMensajes();

    this.pagoEnReintento = pago;
    this.idCitaSeleccionada = Number(pago.id_cita);
    this.monto = Number(pago.monto);

    const metodosDisponibles = ['Yape', 'Plin', 'Efectivo'];

    this.metodoPago = metodosDisponibles.includes(
      pago.metodo_pago || ''
    )
      ? pago.metodo_pago!
      : 'Yape';

    this.codigoOperacion = '';
    this.comprobanteUrl = '';

    this.mostrarFormulario = true;
  }

  // ============================================================
  // CERRAR Y LIMPIAR FORMULARIO
  // ============================================================

  cerrarFormulario(): void {

    if (this.procesandoPago) {
      return;
    }

    this.limpiarFormulario();
  }

  private limpiarFormulario(): void {

    this.mostrarFormulario = false;

    this.idCitaSeleccionada = null;
    this.monto = 0;

    this.metodoPago = 'Yape';
    this.codigoOperacion = '';
    this.comprobanteUrl = '';

    this.pagoEnReintento = null;
  }

  // ============================================================
  // REGISTRAR O REINTENTAR PAGO
  // ============================================================

  registrarPago(): void {

    this.limpiarMensajes();

    if (!this.esPaciente()) {
      this.mensajeError =
        'Solamente los pacientes pueden registrar pagos.';
      return;
    }

    if (!this.idCitaSeleccionada) {
      this.mensajeError = 'No se ha seleccionado una cita.';
      return;
    }

    if (
      !Number.isFinite(Number(this.monto)) ||
      Number(this.monto) <= 0
    ) {
      this.mensajeError = 'El monto debe ser mayor que cero.';
      return;
    }

    const metodosValidos = ['Yape', 'Plin', 'Efectivo'];

    if (!metodosValidos.includes(this.metodoPago)) {
      this.mensajeError = 'Selecciona un método de pago válido.';
      return;
    }

    if (
      ['Yape', 'Plin'].includes(this.metodoPago) &&
      !this.codigoOperacion.trim()
    ) {
      this.mensajeError =
        'Debes ingresar el código de operación.';
      return;
    }

    if (
      this.pagoEnReintento &&
      this.pagoEnReintento.id_pago == null
    ) {
      this.mensajeError = 'No se encontró el pago que deseas reintentar.';
      return;
    }

    const datos: RegistrarPagoRequest = {
      id_cita: Number(this.idCitaSeleccionada),
      monto: Number(this.monto),
      metodo_pago: this.metodoPago,
      codigo_operacion: this.codigoOperacion.trim() || null,
      comprobante_url: this.comprobanteUrl.trim() || null
    };

    this.procesandoPago = true;

    const peticion = this.pagoEnReintento
      ? this.pagoService.reintentarPago(
          this.pagoEnReintento.id_pago!,
          datos
        )
      : this.pagoService.registrarPago(datos);

    peticion
      .pipe(
        timeout(15000),
        finalize(() => {
          this.procesandoPago = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (respuesta) => {

          console.log('Respuesta al registrar pago:', respuesta);

          if (respuesta.estado === 'OK') {

            const eraReintento = this.pagoEnReintento !== null;

            this.mensajeExito =
              respuesta.mensaje ||
              (eraReintento
                ? 'Pago reintentado correctamente.'
                : 'Pago registrado correctamente.');

            if (respuesta.advertencia) {
              this.mensajeError = respuesta.advertencia;
            }

            this.limpiarFormulario();
            this.cargarPagos();

          } else {
            this.mensajeError =
              respuesta.mensaje ||
              'No se pudo procesar el pago.';
          }

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Error al procesar pago:', error);

          this.mensajeError =
            error.name === 'TimeoutError'
              ? 'El servidor tardó demasiado en procesar el pago. Verifica el estado antes de volver a intentarlo.'
              : error.error?.mensaje ||
                'Ocurrió un error al procesar el pago. Intenta nuevamente.';

          this.cdr.detectChanges();
        }
      });
  }

  // ============================================================
  // ACCIONES DEL ADMINISTRADOR
  // ============================================================

  puedeConfirmarPago(pago: Pago): boolean {

    if (!this.esAdmin() || !pago.id_pago) {
      return false;
    }

    return (
      pago.estado_pago === 'En_Revision' ||
      (
        pago.estado_pago === 'Pendiente' &&
        pago.metodo_pago === 'Efectivo'
      )
    );
  }

  puedeRechazarPago(pago: Pago): boolean {

    return (
      this.esAdmin() &&
      !!pago.id_pago &&
      pago.estado_pago === 'En_Revision'
    );
  }

  confirmarPago(pago: Pago): void {

    if (!this.esAdmin() || !pago.id_pago) {
      this.mensajeError =
        'No tienes permisos para confirmar este pago.';
      return;
    }

    if (!this.puedeConfirmarPago(pago)) {
      this.mensajeError =
        'Este pago no puede confirmarse manualmente.';
      return;
    }

    const confirmar = window.confirm(
      `¿Estás seguro de confirmar el pago ${pago.id_pago}?`
    );

    if (!confirmar) {
      return;
    }

    this.limpiarMensajes();
    this.procesandoPago = true;

    this.pagoService.confirmarPago(pago.id_pago)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.procesandoPago = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (respuesta) => {

          if (respuesta.estado === 'OK') {

            this.mensajeExito =
              respuesta.mensaje ||
              'Pago confirmado correctamente.';

            if (respuesta.advertencia) {
              this.mensajeError = respuesta.advertencia;
            }

            this.cargarPagos();

          } else {
            this.mensajeError =
              respuesta.mensaje ||
              'No se pudo confirmar el pago.';
          }

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Error al confirmar pago:', error);

          this.mensajeError =
            error.name === 'TimeoutError'
              ? 'El servidor tardó demasiado en confirmar el pago.'
              : error.error?.mensaje ||
                'No se pudo confirmar el pago.';

          this.cdr.detectChanges();
        }
      });
  }

  rechazarPago(pago: Pago): void {

    if (!this.esAdmin() || !pago.id_pago) {
      this.mensajeError =
        'No tienes permisos para rechazar este pago.';
      return;
    }

    if (!this.puedeRechazarPago(pago)) {
      this.mensajeError =
        'Solamente puedes rechazar pagos en revisión.';
      return;
    }

    const observacion = window.prompt(
      'Ingresa el motivo del rechazo del pago:'
    );

    if (observacion === null) {
      return;
    }

    if (!observacion.trim()) {
      this.mensajeError =
        'Debes indicar el motivo del rechazo.';
      return;
    }

    if (observacion.trim().length > 500) {
      this.mensajeError =
        'La observación no puede superar los 500 caracteres.';
      return;
    }

    this.limpiarMensajes();
    this.procesandoPago = true;

    this.pagoService.rechazarPago(
      pago.id_pago,
      { observacion: observacion.trim() }
    )
      .pipe(
        timeout(15000),
        finalize(() => {
          this.procesandoPago = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({

        next: (respuesta) => {

          if (respuesta.estado === 'OK') {

            this.mensajeExito =
              respuesta.mensaje ||
              'Pago rechazado correctamente.';

            this.cargarPagos();

          } else {
            this.mensajeError =
              respuesta.mensaje ||
              'No se pudo rechazar el pago.';
          }

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error('Error al rechazar pago:', error);

          this.mensajeError =
            error.name === 'TimeoutError'
              ? 'El servidor tardó demasiado en rechazar el pago.'
              : error.error?.mensaje ||
                'No se pudo rechazar el pago.';

          this.cdr.detectChanges();
        }
      });
  }

  // ============================================================
  // UTILIDADES
  // ============================================================

  esAdmin(): boolean {
    return (
      this.rolUsuario === 'ADMIN' ||
      this.rolUsuario === 'SUPERADMIN'
    );
  }

  esPaciente(): boolean {
    return this.rolUsuario === 'PACIENTE';
  }

  obtenerClaseEstado(estado: string): string {

    switch (estado) {

      case 'Pagado':
        return 'estado-pagado';

      case 'En_Revision':
        return 'estado-revision';

      case 'Rechazado':
        return 'estado-rechazado';

      default:
        return 'estado-pendiente';
    }
  }

  obtenerNombreEstado(pago: Pago): string {

    if (
      pago.id_pago == null &&
      pago.estado_cita === 'Confirmada'
    ) {
      return 'Pendiente de pago';
    }

    switch (pago.estado_pago) {

      case 'En_Revision':
        return 'En revisión';

      case 'Pagado':
        return 'Pagado';

      case 'Rechazado':
        return 'Rechazado';

      case 'Anulado':
        return 'Anulado';

      case 'Reembolsado':
        return 'Reembolsado';

      default:
        return 'Pendiente';
    }
  }

  contarEstado(estado: string): number {

    return this.pagos.filter(pago => {

      if (
        estado === 'Pendiente' &&
        pago.id_pago == null &&
        pago.estado_cita === 'Confirmada'
      ) {
        return true;
      }

      return pago.estado_pago === estado;

    }).length;
  }

  limpiarMensajes(): void {
    this.mensajeExito = '';
    this.mensajeError = '';
  }
}
