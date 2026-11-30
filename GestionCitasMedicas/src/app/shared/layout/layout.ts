import { Component, OnDestroy, signal } from '@angular/core';
import {NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AuthService, Usuario } from '../../core/services/auth';

interface NavItem {
  label: string;
  ruta: string;
  icon: string;
  pronto?: boolean;
}

interface NavGrupo {
  titulo: string;
  items: NavItem[];
}

const ICON = {
  inicio: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendario: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  reservar: 'M12 8v8M8 12h8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  pagos: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  turnos: 'M3 9V6h18v3a2.5 2.5 0 0 0 0 5v3H3v-3a2.5 2.5 0 0 0 0-5z',
  historial: 'M9 4h6l1 2h3v15H5V6h3zM9 11h6M9 15h6',
  usuarios: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  medicos: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2M20 11a2 2 0 1 0 0 4',
  especialidades: 'M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 10h5a1 1 0 0 1 1 1v10M2 21h20M8 8h2M8 12h2M8 16h2',
  consultorios: 'M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16M14 12h.01',
  horarios: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  notificaciones: 'M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0',
  auditoria: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z',
  logs: 'M5 4h11a2 2 0 0 1 2 2v14H8a3 3 0 0 1-3-3zM9 9h5M9 13h5'
};

const TITULOS: Record<string, string> = {
  dashboard: 'Inicio',
  citas: 'Citas', 'reservar-cita': 'Reservar cita',
  turnos: 'Turnos',
  historial: 'Historial médico',
  pagos: 'Pagos',
  usuarios: 'Gestión de usuarios',
  pacientes: 'Gestión de pacientes',
  medicos: 'Gestión de médicos',
  especialidades: 'Gestión de especialidades',
  consultorios: 'Gestión de consultorios',
  horarios: 'Gestión de horarios',
  auditoria: 'Auditoría',
  notificaciones: 'Notificaciones',
  'mis-notificaciones': 'Mis notificaciones',
  'usuario-logs': 'Registro de accesos'
};

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.html',
  styleUrl: './layout.css'
})
export class LayoutComponent implements OnDestroy {

  usuario: Usuario | null = null;
  grupos: NavGrupo[] = [];
  titulo = signal('Inicio');
  colapsado = signal(this.leerColapsado());

  readonly fechaHoy = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long'
  }).format(new Date());

  private sub: Subscription;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    this.usuario = this.authService.obtenerUsuario();
    this.grupos = this.construirMenu(this.usuario?.rol?.toLowerCase() ?? '');

    this.actualizarTitulo(this.router.url);
    this.sub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.actualizarTitulo(e.urlAfterRedirects));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get iniciales(): string {
    const n = this.usuario?.nombre?.charAt(0) ?? '';
    const a = this.usuario?.apellido?.charAt(0) ?? '';
    return (n + a).toUpperCase() || '?';
  }

  get nombreRol(): string {
    switch (this.usuario?.rol?.toLowerCase()) {
      case 'admin': return 'Administrador';
      case 'doctor': return 'Médico';
      case 'paciente': return 'Paciente';
      default: return 'Sin rol';
    }
  }

  alternarMenu(): void {
    this.colapsado.update(v => !v);
    try { localStorage.setItem('menu_colapsado', String(this.colapsado())); } catch { /* sin almacenamiento */ }
  }

  private leerColapsado(): boolean {
    try { return localStorage.getItem('menu_colapsado') === 'true'; } catch { return false; }
  }

  cerrarSesion(): void {
    this.authService.cerrarSesion();
    this.router.navigate(['/login']);
  }

  private actualizarTitulo(url: string): void {
    const segmento = url.split('?')[0].split('/').filter(Boolean)[0] ?? 'dashboard';
    this.titulo.set(TITULOS[segmento] ?? 'Panel');
  }

  private construirMenu(rol: string): NavGrupo[] {
    const inicio: NavItem = { label: 'Inicio', ruta: '/dashboard', icon: ICON.inicio };

    if (rol === 'paciente') {
      return [{
        titulo: 'Mi atención',
        items: [
          inicio,
          { label: 'Mis citas', ruta: '/citas', icon: ICON.calendario },
          { label: 'Reservar cita', ruta: '/reservar-cita', icon: ICON.reservar },
          { label: 'Pagos', ruta: '/pagos', icon: ICON.pagos },
          { label: 'Mis turnos', ruta: '/turnos', icon: ICON.turnos },
          { label: 'Historial', ruta: '/historial', icon: ICON.historial },
          { label: 'Mis notificaciones', ruta: '/mis-notificaciones', icon: ICON.notificaciones }
        ]
      }];
    }

    if (rol === 'doctor') {
      return [{
        titulo: 'Consulta',
        items: [
          inicio,
          { label: 'Mis citas', ruta: '/citas', icon: ICON.calendario },
          { label: 'Turnos', ruta: '/turnos', icon: ICON.turnos },
          { label: 'Historial médico', ruta: '/historial', icon: ICON.historial },
          { label: 'Mis notificaciones', ruta: '/mis-notificaciones', icon: ICON.notificaciones }
        ]
      }];
    }

    if (rol === 'admin') {
      return [
        {
          titulo: 'Atención',
          items: [
            inicio,
            { label: 'Citas', ruta: '/citas', icon: ICON.calendario },
            { label: 'Turnos', ruta: '/turnos', icon: ICON.turnos },
            { label: 'Pagos', ruta: '/pagos', icon: ICON.pagos }
          ]
        },
        {
          titulo: 'Administración',
          items: [
            { label: 'Usuarios', ruta: '/usuarios', icon: ICON.usuarios },
            { label: 'Pacientes', ruta: '/pacientes', icon: ICON.usuarios },
            { label: 'Médicos', ruta: '/medicos', icon: ICON.medicos },
            { label: 'Especialidades', ruta: '/especialidades', icon: ICON.especialidades },
            { label: 'Consultorios', ruta: '/consultorios', icon: ICON.consultorios },
            { label: 'Horarios', ruta: '/horarios', icon: ICON.horarios }
          ]
        },
        {
          titulo: 'Control',
          items: [
            { label: 'Notificaciones', ruta: '/notificaciones', icon: ICON.notificaciones },
            { label: 'Auditoría', ruta: '/auditoria', icon: ICON.auditoria },
            { label: 'Registro de accesos', ruta: '/usuario-logs', icon: ICON.logs }
          ]
        }
      ];
    }

    return [{ titulo: '', items: [inicio] }];
  }
}