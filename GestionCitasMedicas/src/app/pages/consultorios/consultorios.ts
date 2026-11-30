
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Consultorio {
  id_consultorio?: number;
  nombre_sala: string;
  piso: number;
  referencia: string;
  estado: string;
}

interface RespuestaConsultorios {
  estado: string;
  cantidad?: number;
  consultorios?: Consultorio[];
  consultorio?: Consultorio;
  mensaje?: string;
  id_consultorio?: number;
}

@Component({
  selector: 'app-consultorios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './consultorios.html',
  styleUrl: './consultorios.css',
})
export class Consultorios implements OnInit {
private readonly apiUrl = `${environment.apiUrl}/consultorios`;
  consultorios: Consultorio[] = [];
  terminoBusqueda = '';

  cargando = false;
  guardando = false;
  mostrandoFormulario = false;
  modoEdicion = false;

  idSeleccionado: number | null = null;

  mensaje = '';
  tipoMensaje: 'exito' | 'error' = 'exito';

  consultorio: Consultorio = this.consultorioVacio();

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.listarConsultorios();
  }

  private consultorioVacio(): Consultorio {
    return {
      nombre_sala: '',
      piso: 0,
      referencia: '',
      estado: 'Disponible',
    };
  }

  private obtenerHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');

    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  listarConsultorios(): void {
    this.cargando = true;

    this.http
      .get<RespuestaConsultorios>(this.apiUrl, {
        headers: this.obtenerHeaders(),
      })
      .subscribe({
        next: (respuesta) => {
          this.consultorios = respuesta.consultorios ?? [];
          this.cargando = false;
        },
        error: (error) => {
          this.cargando = false;
          this.mostrarMensaje(
            error.status === 401 || error.status === 403
              ? 'Tu sesión no es válida o no tienes permiso. Inicia sesión nuevamente.'
              : 'No se pudieron cargar los consultorios. Verifica que el servidor esté activo.',
            'error'
          );
        },
      });
  }

  get consultoriosFiltrados(): Consultorio[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();

    if (!termino) {
      return this.consultorios;
    }

    return this.consultorios.filter((item) =>
      [
        item.nombre_sala,
        String(item.piso),
        item.referencia ?? '',
        item.estado,
      ].some((valor) => valor.toLowerCase().includes(termino))
    );
  }

  get totalDisponibles(): number {
    return this.consultorios.filter(
      (item) => item.estado.toLowerCase() === 'disponible'
    ).length;
  }

  get totalNoDisponibles(): number {
    return this.consultorios.filter(
      (item) => item.estado.toLowerCase() === 'no disponible'
    ).length;
  }

  abrirFormulario(): void {
    this.modoEdicion = false;
    this.idSeleccionado = null;
    this.consultorio = this.consultorioVacio();
    this.mensaje = '';
    this.mostrandoFormulario = true;
  }

  editarConsultorio(item: Consultorio): void {
    this.modoEdicion = true;
    this.idSeleccionado = item.id_consultorio ?? null;

    this.consultorio = {
      id_consultorio: item.id_consultorio,
      nombre_sala: item.nombre_sala,
      piso: item.piso,
      referencia: item.referencia ?? '',
      estado: item.estado,
    };

    this.mensaje = '';
    this.mostrandoFormulario = true;
  }

  cerrarFormulario(): void {
    if (this.guardando) {
      return;
    }

    this.mostrandoFormulario = false;
    this.consultorio = this.consultorioVacio();
    this.idSeleccionado = null;
  }

  guardarConsultorio(): void {
    const nombre = this.consultorio.nombre_sala.trim();

    if (!nombre) {
      this.mostrarMensaje('Ingresa el nombre de la sala.', 'error');
      return;
    }

    if (
      this.consultorio.piso === null ||
      this.consultorio.piso === undefined ||
      this.consultorio.piso === ('' as unknown as number) ||
      !Number.isInteger(Number(this.consultorio.piso)) ||
      Number(this.consultorio.piso) < 0
    ) {
      this.mostrarMensaje(
        'El piso debe ser un número entero mayor o igual a 0.',
        'error'
      );
      return;
    }

    if (!this.consultorio.estado) {
      this.mostrarMensaje('Selecciona el estado del consultorio.', 'error');
      return;
    }

    const datos = {
      nombre_sala: nombre,
      piso: Number(this.consultorio.piso),
      referencia: this.consultorio.referencia.trim(),
      estado: this.consultorio.estado,
    };

    this.guardando = true;

    if (this.modoEdicion && this.idSeleccionado !== null) {
      this.http
        .put<RespuestaConsultorios>(
          `${this.apiUrl}/${this.idSeleccionado}`,
          datos,
          { headers: this.obtenerHeaders() }
        )
        .subscribe({
          next: (respuesta) => {
            this.guardando = false;
            this.mostrandoFormulario = false;
            this.mostrarMensaje(
              respuesta.mensaje ?? 'Consultorio actualizado correctamente.',
              'exito'
            );
            this.listarConsultorios();
          },
          error: (error) => {
            this.guardando = false;
            this.mostrarMensaje(
              error.error?.mensaje ?? 'No se pudo actualizar el consultorio.',
              'error'
            );
          },
        });
    } else {
      this.http
        .post<RespuestaConsultorios>(this.apiUrl, datos, {
          headers: this.obtenerHeaders(),
        })
        .subscribe({
          next: (respuesta) => {
            this.guardando = false;
            this.mostrandoFormulario = false;
            this.mostrarMensaje(
              respuesta.mensaje ?? 'Consultorio registrado correctamente.',
              'exito'
            );
            this.listarConsultorios();
          },
          error: (error) => {
            this.guardando = false;
            this.mostrarMensaje(
              error.error?.mensaje ?? 'No se pudo registrar el consultorio.',
              'error'
            );
          },
        });
    }
  }

  eliminarConsultorio(item: Consultorio): void {
    if (!item.id_consultorio) {
      this.mostrarMensaje('No se encontró el ID del consultorio.', 'error');
      return;
    }

    const confirmar = window.confirm(
      `¿Estás segura de eliminar "${item.nombre_sala}"? Esta acción no se puede deshacer.`
    );

    if (!confirmar) {
      return;
    }

    this.http
      .delete<RespuestaConsultorios>(
        `${this.apiUrl}/${item.id_consultorio}`,
        { headers: this.obtenerHeaders() }
      )
      .subscribe({
        next: (respuesta) => {
          this.mostrarMensaje(
            respuesta.mensaje ?? 'Consultorio eliminado correctamente.',
            'exito'
          );
          this.listarConsultorios();
        },
        error: (error) => {
          this.mostrarMensaje(
            error.error?.mensaje ??
              'No se pudo eliminar el consultorio. Puede tener citas relacionadas.',
            'error'
          );
        },
      });
  }

  mostrarMensaje(
    mensaje: string,
    tipo: 'exito' | 'error' = 'exito'
  ): void {
    this.mensaje = mensaje;
    this.tipoMensaje = tipo;
  }

  limpiarBusqueda(): void {
    this.terminoBusqueda = '';
  }
}
