import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';

interface Notificacion {
  id_notificacion: number;
  id_cita: number | null;
  mensaje: string;
  fecha_envio: string;
  leido: number | boolean;
}

interface RespuestaNotificaciones {
  estado: string;
  notificaciones: Notificacion[];
}

@Component({
  selector: 'app-mis-notificaciones',
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="notificaciones">

      <header class="encabezado">
        <h2>Mis notificaciones</h2>

        @if (noLeidas() > 0) {
          <span class="contador">{{ noLeidas() }} sin leer</span>
        }
      </header>

      @if (cargando()) {

        <p class="vacio">Cargando…</p>

      } @else if (error()) {

        <p class="error" role="alert">{{ error() }}</p>

      } @else if (notificaciones().length === 0) {

        <p class="vacio">No tiene notificaciones.</p>

      } @else {

        <ul class="lista">
          @for (n of notificaciones(); track n.id_notificacion) {

            <li>
              <button
                type="button"
                class="item"
                [class.nueva]="!n.leido"
                (click)="marcarLeida(n)"
              >
                <span class="mensaje">{{ n.mensaje }}</span>
                <span class="fecha">{{ n.fecha_envio | date: 'dd/MM/yyyy HH:mm' }}</span>
              </button>
            </li>

          }
        </ul>

      }

    </section>
  `,
  styles: [`
    .notificaciones { max-width: 760px; }

    .encabezado {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 18px;
    }

    .encabezado h2 { margin: 0; font-size: 20px; }

    .contador {
      padding: 4px 10px;
      border-radius: 999px;
      background: #14948a;
      color: #fff;
      font-size: 12px;
      font-weight: 700;
    }

    .lista {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 10px;
    }

    .item {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 14px 16px;
      border: 1px solid #d9e2e1;
      border-radius: 12px;
      background: #fff;
      text-align: left;
      font: inherit;
      cursor: pointer;
    }

    .item.nueva {
      border-left: 4px solid #14948a;
      background: #f0faf9;
      font-weight: 600;
    }

    .fecha { font-size: 12px; color: #6b7c7a; font-weight: 400; }

    .vacio { color: #6b7c7a; }

    .error { color: #b42318; }
  `]
})
export class MisNotificacionesComponent implements OnInit {

  private api = inject(ApiService);
  private authService = inject(AuthService);

  notificaciones = signal<Notificacion[]>([]);
  cargando = signal(true);
  error = signal('');

  noLeidas = computed(
    () => this.notificaciones().filter((n) => !n.leido).length
  );

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {

    const idUsuario = this.authService.obtenerIdUsuario();

    if (!idUsuario) {
      this.cargando.set(false);
      return;
    }

    this.api
      .get<RespuestaNotificaciones>(`notificaciones/usuario/${idUsuario}`)
      .subscribe({

        next: (respuesta) => {
          this.notificaciones.set(respuesta.notificaciones ?? []);
          this.cargando.set(false);
        },

        error: () => {
          this.error.set('No se pudieron cargar las notificaciones.');
          this.cargando.set(false);
        }
      });
  }

  marcarLeida(notificacion: Notificacion): void {

    if (notificacion.leido) {
      return;
    }

    this.api
      .put(`notificaciones/${notificacion.id_notificacion}/leida`, {})
      .subscribe({

        next: () => {
          this.notificaciones.update((lista) =>
            lista.map((n) =>
              n.id_notificacion === notificacion.id_notificacion
                ? { ...n, leido: 1 }
                : n
            )
          );
        }
      });
  }
}