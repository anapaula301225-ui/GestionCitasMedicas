
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CambiarEstadoCitaResponse {
  estado: string;
  mensaje?: string;
  resultado?: any;
}

@Injectable({
  providedIn: 'root'
})
export class CitaService {

private readonly apiUrl = `${environment.apiUrl}/citas`;
  constructor(private http: HttpClient) {}

  cambiarEstado(
    idCita: number,
    estado: string
  ): Observable<CambiarEstadoCitaResponse> {

    return this.http.put<CambiarEstadoCitaResponse>(
      `${this.apiUrl}/${idCita}/estado`,
      { estado }
    );
  }

  confirmarCita(
    idCita: number
  ): Observable<CambiarEstadoCitaResponse> {

    return this.cambiarEstado(idCita, 'Confirmada');
  }

  cancelarCita(
    idCita: number
  ): Observable<CambiarEstadoCitaResponse> {

    return this.http.put<CambiarEstadoCitaResponse>(
      `${this.apiUrl}/${idCita}/cancelar`,
      {}
    );
  }

    // Descarga la constancia de la cita en PDF.
  descargarConstancia(idCita: number): Observable<Blob> {

    return this.http.get(
      `${this.apiUrl}/${idCita}/constancia`,
      { responseType: 'blob' }
    );
  }
}
