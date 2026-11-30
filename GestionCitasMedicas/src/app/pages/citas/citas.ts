
import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { DecimalPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';
import { CitaService } from '../../core/services/cita.service';
import { Cita } from '../../core/models/cita.model';

@Component({
  selector: 'app-citas',
  standalone: true,
  imports: [
    DecimalPipe,
    DatePipe,
    RouterLink
  ],
  templateUrl: './citas.html',
  styleUrl: './citas.css'
})
export class CitasComponent implements OnInit {

  citas: Cita[] = [];

  cargando = true;
  error = '';

  rolUsuario = '';

  confirmandoCita: number | null = null;
  descargandoConstancia: number | null = null;

  constructor(
    private api: ApiService,
    private authService: AuthService,
    private citaService: CitaService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarCitas();
  }

  cargarCitas(): void {

    this.cargando = true;
    this.error = '';
    this.citas = [];

    const usuario = this.authService.obtenerUsuario();

    console.log(
      '👤 Usuario de la sesión:',
      usuario
    );

    if (!usuario) {

      this.error =
        'No se encontró la sesión del usuario.';

      this.cargando = false;

      this.cdr.detectChanges();

      return;
    }

    this.rolUsuario =
      usuario.rol?.toUpperCase() ?? '';

    console.log(
      '🔐 Rol del usuario:',
      this.rolUsuario
    );


    // ==========================================
    // PACIENTE
    // ==========================================

    if (
      this.rolUsuario === 'PACIENTE' ||
      this.rolUsuario === 'CLIENTE'
    ) {

      this.cargarCitasPaciente(
        usuario.id_usuario
      );

      return;
    }


    // ==========================================
    // MÉDICO
    // ==========================================

    if (
      this.rolUsuario === 'MEDICO' ||
      this.rolUsuario === 'MÉDICO' ||
      this.rolUsuario === 'DOCTOR'
    ) {

      this.cargarCitasMedico(
        usuario.id_usuario
      );

      return;
    }


    // ==========================================
    // ADMIN
    // ==========================================

    if (
      this.rolUsuario === 'ADMIN' ||
      this.rolUsuario === 'SUPERADMIN'
    ) {

      this.cargarTodasLasCitas();

      return;
    }


    this.error =
      'Este usuario no tiene permiso para consultar citas.';

    this.cargando = false;

    this.cdr.detectChanges();

    console.warn(
      '⚠️ Rol sin acceso a citas:',
      usuario.rol
    );
  }


  // ==========================================
  // CITAS DEL PACIENTE
  // ==========================================

  private cargarCitasPaciente(
    idUsuario: number
  ): void {

    console.log(
      '🏥 Buscando paciente asociado al usuario:',
      idUsuario
    );

    this.api.get<any>(
      `pacientes/usuario/${idUsuario}`
    ).subscribe({

      next: (respuestaPaciente) => {

        console.log(
          '🏥 Respuesta del paciente:',
          respuestaPaciente
        );

        const paciente =
          respuestaPaciente?.paciente;

        if (!paciente) {

          this.error =
            'No se encontró un paciente asociado a este usuario.';

          this.cargando = false;

          this.cdr.detectChanges();

          return;
        }

        console.log(
          '✅ Paciente encontrado:',
          paciente
        );

        this.api.get<any>(
          `citas/paciente/${paciente.id_paciente}`
        ).subscribe({

          next: (respuestaCitas) => {

            console.log(
              '📅 Respuesta de citas del paciente:',
              respuestaCitas
            );

            this.citas =
              Array.isArray(respuestaCitas?.citas)
                ? respuestaCitas.citas
                : [];

            console.log(
              '📋 Citas del paciente cargadas:',
              this.citas
            );

            this.finalizarCarga();
          },

          error: (error) => {

            console.error(
              '❌ Error al cargar las citas del paciente:',
              error
            );

            this.error =
              error?.error?.mensaje ??
              'No se pudieron cargar las citas del paciente.';

            this.cargando = false;

            this.cdr.detectChanges();
          }

        });
      },

      error: (error) => {

        console.error(
          '❌ Error al obtener el paciente:',
          error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudo obtener la información del paciente.';

        this.cargando = false;

        this.cdr.detectChanges();
      }

    });
  }


  // ==========================================
  // CITAS DEL MÉDICO
  // ==========================================

  private cargarCitasMedico(
    idUsuario: number
  ): void {

    console.log(
      '👨‍⚕️ Buscando citas del médico. ID usuario:',
      idUsuario
    );

    this.api.get<any>(
      `citas/doctor/usuario/${idUsuario}`
    ).subscribe({

      next: (respuestaCitas) => {

        console.log(
          '📅 Respuesta de citas del médico:',
          respuestaCitas
        );

        this.citas =
          Array.isArray(respuestaCitas?.citas)
            ? respuestaCitas.citas
            : [];

        console.log(
          '📋 Citas del médico cargadas:',
          this.citas
        );

        this.finalizarCarga();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar las citas del médico:',
          error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar las citas del médico.';

        this.cargando = false;

        this.cdr.detectChanges();
      }

    });
  }


  // ==========================================
  // TODAS LAS CITAS - ADMIN
  // ==========================================

  private cargarTodasLasCitas(): void {

    console.log(
      '👑 Cargando todas las citas para ADMIN'
    );

    this.api.get<any>(
      'citas'
    ).subscribe({

      next: (respuestaCitas) => {

        console.log(
          '📅 Respuesta de todas las citas:',
          respuestaCitas
        );

        this.citas =
          Array.isArray(respuestaCitas?.citas)
            ? respuestaCitas.citas
            : [];

        console.log(
          '📋 Todas las citas cargadas:',
          this.citas
        );

        this.finalizarCarga();
      },

      error: (error) => {

        console.error(
          '❌ Error al cargar todas las citas:',
          error
        );

        this.error =
          error?.error?.mensaje ??
          'No se pudieron cargar las citas.';

        this.cargando = false;

        this.cdr.detectChanges();
      }

    });
  }


  // ==========================================
  // CONFIRMAR CITA
  // ==========================================

  confirmarCita(
    cita: Cita
  ): void {

    if (cita.estado_cita !== 'Pendiente') {

      console.warn(
        '⚠️ Esta cita no está pendiente:',
        cita.estado_cita
      );

      return;
    }

    if (this.confirmandoCita !== null) {
      return;
    }

    console.log(
      '🔄 Confirmando cita:',
      cita.id_cita
    );

    this.confirmandoCita = cita.id_cita;

    this.error = '';

    this.citaService
      .confirmarCita(cita.id_cita)
      .subscribe({

        next: (respuesta) => {

          console.log(
            '✅ Respuesta al confirmar:',
            respuesta
          );

          cita.estado_cita = 'Confirmada';

          this.confirmandoCita = null;

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error(
            '❌ Error al confirmar la cita:',
            error
          );

          this.confirmandoCita = null;

          this.error =
            error?.error?.mensaje ??
            'No se pudo confirmar la cita.';

          this.cdr.detectChanges();
        }

      });
  }

  // ==========================================
  // DESCARGAR CONSTANCIA EN PDF
  // ==========================================

  descargarConstancia(
    cita: Cita
  ): void {

    if (this.descargandoConstancia !== null) {
      return;
    }

    this.descargandoConstancia = cita.id_cita;

    this.error = '';

    this.citaService
      .descargarConstancia(cita.id_cita)
      .subscribe({

        next: (pdf) => {

          const url = URL.createObjectURL(pdf);

          const enlace = document.createElement('a');

          enlace.href = url;
          enlace.download = `constancia-cita-${cita.id_cita}.pdf`;
          enlace.click();

          URL.revokeObjectURL(url);

          this.descargandoConstancia = null;

          this.cdr.detectChanges();
        },

        error: (error) => {

          console.error(
            '❌ Error al descargar la constancia:',
            error
          );

          this.descargandoConstancia = null;

          this.error =
            error?.status === 403
              ? 'No tienes permiso para descargar esta constancia.'
              : 'No se pudo descargar la constancia.';

          this.cdr.detectChanges();
        }

      });
  }

  // ==========================================
  // FINALIZAR CARGA
  // ==========================================

  private finalizarCarga(): void {

    this.cargando = false;

    console.log(
      '🚦 Estado final:',
      {
        cargando: this.cargando,
        error: this.error,
        cantidad: this.citas.length,
        rol: this.rolUsuario
      }
    );

    this.cdr.detectChanges();
  }
}

