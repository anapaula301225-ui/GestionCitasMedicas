
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

interface Especialidad {
  id_especialidad?: number;
  nombre: string;
  descripcion: string;
  estado: string;
}

interface RespuestaEspecialidades {
  estado: string;
  cantidad: number;
  especialidades: Especialidad[];
}

interface RespuestaApi {
  estado: string;
  mensaje?: string;
  id_especialidad?: number;
  especialidad?: Especialidad;
}

@Component({
  selector: 'app-especialidades',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './especialidades.html',
  styleUrl: './especialidades.css',
})
export class Especialidades implements OnInit {

  especialidades: Especialidad[] = [];

  especialidadSeleccionada: Especialidad = this.nuevaEspecialidad();

  terminoBusqueda = '';

  mostrarFormulario = false;
  modoEdicion = false;
  cargando = false;
  guardando = false;

  mensaje = '';
  tipoMensaje: 'success' | 'error' = 'success';

  // Debe coincidir con la ruta configurada en tu backend Express.
  private readonly apiUrl = `${environment.apiUrl}/especialidades`;
  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.listarEspecialidades();
  }

  private obtenerHeaders(): HttpHeaders {
    // Ajustar la clave si tu login guarda el token con otro nombre.
    const token = localStorage.getItem('token');

    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private get<T>(url: string): Observable<T> {
    return this.http.get<T>(url, {
      headers: this.obtenerHeaders(),
    });
  }

  private post<T>(url: string, datos: unknown): Observable<T> {
    return this.http.post<T>(url, datos, {
      headers: this.obtenerHeaders(),
    });
  }

  private put<T>(url: string, datos: unknown): Observable<T> {
    return this.http.put<T>(url, datos, {
      headers: this.obtenerHeaders(),
    });
  }

  private delete<T>(url: string): Observable<T> {
    return this.http.delete<T>(url, {
      headers: this.obtenerHeaders(),
    });
  }

  private nuevaEspecialidad(): Especialidad {
    return {
      nombre: '',
      descripcion: '',
      estado: 'Activo',
    };
  }

  listarEspecialidades(): void {
    this.cargando = true;

    this.get<RespuestaEspecialidades>(this.apiUrl).subscribe({
      next: (respuesta) => {
        this.especialidades = respuesta.especialidades ?? [];
        this.cargando = false;
      },
      error: (error) => {
        console.error('Error al listar especialidades:', error);

        this.especialidades = [];
        this.cargando = false;

        this.mostrarMensaje(
          this.obtenerMensajeError(
            error,
            'No se pudieron cargar las especialidades.'
          ),
          'error'
        );
      },
    });
  }

  get especialidadesFiltradas(): Especialidad[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();

    if (!termino) {
      return this.especialidades;
    }

    return this.especialidades.filter((especialidad) =>
      (especialidad.nombre ?? '').toLowerCase().includes(termino) ||
      (especialidad.descripcion ?? '').toLowerCase().includes(termino) ||
      (especialidad.estado ?? '').toLowerCase().includes(termino)
    );
  }

  abrirFormulario(): void {
    this.especialidadSeleccionada = this.nuevaEspecialidad();
    this.modoEdicion = false;
    this.mostrarFormulario = true;
    this.mensaje = '';
  }

  editarEspecialidad(especialidad: Especialidad): void {
    this.especialidadSeleccionada = {
      ...especialidad,
      descripcion: especialidad.descripcion ?? '',
      estado: especialidad.estado || 'Activo',
    };

    this.modoEdicion = true;
    this.mostrarFormulario = true;
    this.mensaje = '';
  }

  guardarEspecialidad(): void {
    if (this.guardando) {
      return;
    }

    const nombre = this.especialidadSeleccionada.nombre.trim();

    if (!nombre) {
      this.mostrarMensaje(
        'El nombre de la especialidad es obligatorio.',
        'error'
      );
      return;
    }

    if (this.modoEdicion && !this.especialidadSeleccionada.estado) {
      this.mostrarMensaje(
        'Debes seleccionar el estado de la especialidad.',
        'error'
      );
      return;
    }

    const datos = {
      nombre,
      descripcion: this.especialidadSeleccionada.descripcion.trim(),
      estado: this.especialidadSeleccionada.estado || 'Activo',
    };

    this.guardando = true;

    if (this.modoEdicion) {
      const id = this.especialidadSeleccionada.id_especialidad;

      if (id == null) {
        this.guardando = false;
        this.mostrarMensaje(
          'No se encontró el identificador de la especialidad.',
          'error'
        );
        return;
      }

      this.put<RespuestaApi>(`${this.apiUrl}/${id}`, datos).subscribe({
        next: (respuesta) => {
          this.guardando = false;
          this.cerrarFormulario();
          this.listarEspecialidades();

          this.mostrarMensaje(
            respuesta.mensaje || 'Especialidad actualizada correctamente.',
            'success'
          );
        },
        error: (error) => {
          this.guardando = false;
          console.error('Error al actualizar especialidad:', error);

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo actualizar la especialidad.'
            ),
            'error'
          );
        },
      });
    } else {
      this.post<RespuestaApi>(this.apiUrl, datos).subscribe({
        next: (respuesta) => {
          this.guardando = false;
          this.cerrarFormulario();
          this.listarEspecialidades();

          this.mostrarMensaje(
            respuesta.mensaje || 'Especialidad registrada correctamente.',
            'success'
          );
        },
        error: (error) => {
          this.guardando = false;
          console.error('Error al registrar especialidad:', error);

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo registrar la especialidad.'
            ),
            'error'
          );
        },
      });
    }
  }

  eliminarEspecialidad(especialidad: Especialidad): void {
    const id = especialidad.id_especialidad;

    if (id == null) {
      this.mostrarMensaje(
        'No se encontró el identificador de la especialidad.',
        'error'
      );
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas eliminar la especialidad "${especialidad.nombre}"?`
    );

    if (!confirmar) {
      return;
    }

    this.delete<RespuestaApi>(`${this.apiUrl}/${id}`).subscribe({
      next: (respuesta) => {
        this.listarEspecialidades();

        this.mostrarMensaje(
          respuesta.mensaje || 'Especialidad eliminada correctamente.',
          'success'
        );
      },
      error: (error) => {
        console.error('Error al eliminar especialidad:', error);

        this.mostrarMensaje(
          this.obtenerMensajeError(
            error,
            'No se pudo eliminar la especialidad. Puede tener médicos relacionados.'
          ),
          'error'
        );
      },
    });
  }

  cerrarFormulario(): void {
    this.mostrarFormulario = false;
    this.modoEdicion = false;
    this.especialidadSeleccionada = this.nuevaEspecialidad();
  }

  private obtenerMensajeError(
    error: any,
    mensajePredeterminado: string
  ): string {
    if (error?.status === 401 || error?.status === 403) {
      return 'Tu sesión no es válida o no tienes permiso. Inicia sesión nuevamente.';
    }

    return error?.error?.mensaje || mensajePredeterminado;
  }

  private mostrarMensaje(
    mensaje: string,
    tipo: 'success' | 'error'
  ): void {
    this.mensaje = mensaje;
    this.tipoMensaje = tipo;
  }
}
