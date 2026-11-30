import {
  ChangeDetectorRef,
  Component,
  OnInit
} from '@angular/core';

import { DatePipe } from '@angular/common';

import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';
import { Historial } from '../../core/models/historial.model';

@Component({
  selector: 'app-historial',
  standalone: true,
  imports: [
    DatePipe
  ],
  templateUrl: './historial.html',
  styleUrl: './historial.css'
})
export class HistorialComponent implements OnInit {

  historiales: Historial[] = [];

  cargando = true;
  error = '';

  rolUsuario = '';

  constructor(
    private api: ApiService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarHistorial();
  }


  // ======================================================
  // CARGAR HISTORIAL SEGÚN EL ROL
  // ======================================================

  cargarHistorial(): void {

    this.cargando = true;
    this.error = '';
    this.historiales = [];

    const usuario = this.authService.obtenerUsuario();

    console.log('👤 Usuario de la sesión:', usuario);


    if (!usuario) {

      this.error = 'No se encontró la sesión del usuario.';

      this.cargando = false;

      this.cdr.detectChanges();

      return;
    }


    this.rolUsuario = usuario.rol?.toUpperCase() ?? '';

    console.log('🔐 Rol del usuario:', this.rolUsuario);


    // ==================================================
    // PACIENTE
    // ==================================================

    if (
      this.rolUsuario === 'PACIENTE' ||
      this.rolUsuario === 'CLIENTE'
    ) {

      this.cargarHistorialPaciente(
        usuario.id_usuario
      );

      return;
    }


    // ==================================================
    // MÉDICO
    // ==================================================

    if (
      this.rolUsuario === 'MEDICO' ||
      this.rolUsuario === 'MÉDICO' ||
      this.rolUsuario === 'DOCTOR'
    ) {

      this.cargarHistorialMedico(
        usuario.id_usuario
      );

      return;
    }


    // ==================================================
    // ROL NO PERMITIDO
    // ==================================================

    this.error =
      'Este usuario no tiene permiso para consultar el historial.';

    this.cargando = false;

    this.cdr.detectChanges();

    console.warn(
      '⚠️ Rol sin acceso al historial:',
      usuario.rol
    );
  }


  // ======================================================
  // HISTORIAL DEL PACIENTE
  // ======================================================

  private cargarHistorialPaciente(
    idUsuario: number
  ): void {

    console.log(
      '🏥 Buscando paciente asociado al usuario:',
      idUsuario
    );


    // Primero obtenemos el paciente relacionado
    // con el usuario autenticado.

    this.api
      .get<any>(`pacientes/usuario/${idUsuario}`)
      .subscribe({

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


          // ============================================
          // OBTENER HISTORIAL
          // ============================================

          this.api
            .get<any>(
              `historial/paciente/${paciente.id_paciente}`
            )
            .subscribe({

              next: (respuestaHistorial) => {

                console.log(
                  '📋 Respuesta del historial del paciente:',
                  respuestaHistorial
                );


                this.historiales =
                  Array.isArray(
                    respuestaHistorial?.historiales
                  )
                    ? respuestaHistorial.historiales
                    : [];


                console.log(
                  '📋 Historiales cargados:',
                  this.historiales
                );


                this.finalizarCarga();
              },


              error: (error) => {

                console.error(
                  '❌ Error al cargar el historial del paciente:',
                  error
                );


                this.error =
                  error?.error?.mensaje ??
                  'No se pudo cargar el historial del paciente.';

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


  // ======================================================
  // HISTORIAL DEL MÉDICO
  // ======================================================

  private cargarHistorialMedico(
    idUsuario: number
  ): void {

    console.log(
      '👨‍⚕️ Buscando historial del médico. ID usuario:',
      idUsuario
    );


    this.api
      .get<any>(
        `historial/doctor/usuario/${idUsuario}`
      )
      .subscribe({

        next: (respuestaHistorial) => {

          console.log(
            '📋 Respuesta del historial del médico:',
            respuestaHistorial
          );


          this.historiales =
            Array.isArray(
              respuestaHistorial?.historiales
            )
              ? respuestaHistorial.historiales
              : [];


          console.log(
            '📋 Historiales del médico cargados:',
            this.historiales
          );


          this.finalizarCarga();
        },


        error: (error) => {

          console.error(
            '❌ Error al cargar el historial del médico:',
            error
          );


          this.error =
            error?.error?.mensaje ??
            'No se pudo cargar el historial del médico.';

          this.cargando = false;

          this.cdr.detectChanges();
        }
      });
  }


  // ======================================================
  // FINALIZAR CARGA
  // ======================================================

  private finalizarCarga(): void {

    this.cargando = false;

    console.log(
      '🚦 Estado final del historial:',
      {
        cargando: this.cargando,
        error: this.error,
        cantidad: this.historiales.length,
        rol: this.rolUsuario
      }
    );

    this.cdr.detectChanges();
  }
}