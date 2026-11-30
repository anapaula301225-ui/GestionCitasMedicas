import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home/home';
import { LoginComponent } from './pages/login/login';
import { RegistroComponent } from './pages/registro/registro';
import { RecuperarPasswordComponent } from './pages/recuperar-password/recuperar-password';
import { RestablecerPasswordComponent } from './pages/restablecer-password/restablecer-password';

import { DashboardComponent } from './pages/dashboard/dashboard';
import { CitasComponent } from './pages/citas/citas';
import { ReservarCitaComponent } from './pages/reservar-cita/reservar-cita';
import { TurnosComponent } from './pages/turnos/turnos';
import { HistorialComponent } from './pages/historial/historial';
import { PagosComponent } from './pages/pagos/pagos';

import { LayoutComponent } from './shared/layout/layout';
import { authGuard } from './core/guards/auth-guard';
import { rolGuard } from './core/guards/rol-guard';

import { UsuariosComponent } from './pages/usuarios/usuarios';
import { PacientesComponent } from './pages/pacientes/pacientes';
import { MedicosComponent } from './pages/medicos/medicos';

import { Especialidades } from './pages/especialidades/especialidades';
import { Consultorios } from './pages/consultorios/consultorios';
import { Horarios } from './pages/horarios/horarios';
import { AuditoriaComponent } from './pages/auditoria/auditoria';
import { NotificacionesComponent } from './pages/notificaciones/notificaciones';
import { UsuarioLogsComponent } from './pages/usuario-logs/usuario-logs';
import { PerfilComponent } from './pages/perfil/perfil';
import { MisNotificacionesComponent } from './pages/mis-notificaciones/mis-notificaciones';

export const routes: Routes = [

  // =========================
  // PÁGINAS PÚBLICAS
  // =========================

  {
    path: '',
    component: HomeComponent,
    pathMatch: 'full'
  },

  {
    path: 'login',
    component: LoginComponent
  },

  {
    path: 'registro',
    component: RegistroComponent
  },

  {
    path: 'recuperar-password',
    component: RecuperarPasswordComponent
  },

  {
    path: 'restablecer-password',
    component: RestablecerPasswordComponent
  },


  // =========================
  // ÁREA PRIVADA
  // =========================

  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],

    children: [

      // Todos los usuarios con sesión
      { path: 'dashboard', component: DashboardComponent },
      { path: 'citas', component: CitasComponent },
      { path: 'perfil', component: PerfilComponent },

      // Paciente
      {
        path: 'reservar-cita',
        component: ReservarCitaComponent,
        canActivate: [rolGuard],
        data: { roles: ['PACIENTE'] }
      },

      // Paciente, médico y administrador
      {
        path: 'turnos',
        component: TurnosComponent,
        canActivate: [rolGuard],
        data: { roles: ['PACIENTE', 'DOCTOR', 'ADMIN'] }
      },

      // Paciente y médico
      {
        path: 'historial',
        component: HistorialComponent,
        canActivate: [rolGuard],
        data: { roles: ['PACIENTE', 'DOCTOR'] }
      },

      {
        path: 'mis-notificaciones',
        component: MisNotificacionesComponent,
        canActivate: [rolGuard],
        data: { roles: ['PACIENTE', 'DOCTOR'] }
      },

      // Paciente y administrador
      {
        path: 'pagos',
        component: PagosComponent,
        canActivate: [rolGuard],
        data: { roles: ['PACIENTE', 'ADMIN'] }
      },

      // Solo administrador
      {
        path: 'usuarios',
        component: UsuariosComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'pacientes',
        component: PacientesComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'medicos',
        component: MedicosComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'especialidades',
        component: Especialidades,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'consultorios',
        component: Consultorios,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'horarios',
        component: Horarios,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'auditoria',
        component: AuditoriaComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'notificaciones',
        component: NotificacionesComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      },

      {
        path: 'usuario-logs',
        component: UsuarioLogsComponent,
        canActivate: [rolGuard],
        data: { roles: ['ADMIN'] }
      }

    ]
  },


  // =========================
  // RUTA NO ENCONTRADA
  // =========================

  {
    path: '**',
    redirectTo: ''
  }
];