
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

// ============================================================
// INTERFACES
// ============================================================

export interface Pago {
  id_pago: number | null;
  id_cita: number;
  fecha: string;
  hora: string;
  monto: number;
  fecha_registro: string | null;
  fecha_pago: string | null;
  metodo_pago: string | null;
  estado_pago: string;
  estado_cita?: string;
  codigo_operacion: string | null;
  comprobante_url: string | null;
  observacion: string | null;
  id_paciente: number;
  paciente: string;
  id_doctor: number;
  medico: string;
}

export interface PagoResponse {
  estado: string;
  cantidad?: number;
  pagos?: Pago[];
  pago?: Pago;
  mensaje?: string;
  resultado?: any;
  turno?: any;
  advertencia?: string | null;
}

export interface RegistrarPagoRequest {
  id_cita: number;
  monto: number;
  metodo_pago: string;
  codigo_operacion?: string | null;
  comprobante_url?: string | null;
}

export interface RechazarPagoRequest {
  observacion: string;
}

// ============================================================
// SERVICIO DE PAGOS
// ============================================================

@Injectable({
  providedIn: 'root'
})
export class PagoService {

  private readonly apiUrl = `${environment.apiUrl}/pagos`;

  constructor(private http: HttpClient) {}

  // ==========================================================
  // LISTAR PAGOS
  // ==========================================================

  listarPagos(): Observable<PagoResponse> {
    return this.http.get<PagoResponse>(this.apiUrl);
  }

  // ==========================================================
  // LISTAR PAGOS DEL PACIENTE
  // ==========================================================

  listarMisPagos(): Observable<PagoResponse> {
    return this.http.get<PagoResponse>(
      `${this.apiUrl}/mis-pagos`
    );
  }

  // ==========================================================
  // OBTENER PAGO POR ID
  // ==========================================================

  obtenerPago(id: number): Observable<PagoResponse> {
    return this.http.get<PagoResponse>(
      `${this.apiUrl}/${id}`
    );
  }

  // ==========================================================
  // REGISTRAR PAGO
  // ==========================================================

  registrarPago(
    datos: RegistrarPagoRequest
  ): Observable<PagoResponse> {
    return this.http.post<PagoResponse>(
      this.apiUrl,
      datos
    );
  }

  // ==========================================================
  // CONFIRMAR PAGO
  // ==========================================================

  confirmarPago(id: number): Observable<PagoResponse> {
    return this.http.put<PagoResponse>(
      `${this.apiUrl}/${id}/confirmar`,
      {}
    );
  }

  // ==========================================================
  // RECHAZAR PAGO
  // ==========================================================

  rechazarPago(
    id: number,
    datos: RechazarPagoRequest
  ): Observable<PagoResponse> {
    return this.http.put<PagoResponse>(
      `${this.apiUrl}/${id}/rechazar`,
      datos
    );
  }

  // ==========================================================
  // REINTENTAR PAGO
  // ==========================================================

  reintentarPago(
    id: number,
    datos: RegistrarPagoRequest
  ): Observable<PagoResponse> {
    return this.http.put<PagoResponse>(
      `${this.apiUrl}/${id}/reintentar`,
      datos
    );
  }
}
