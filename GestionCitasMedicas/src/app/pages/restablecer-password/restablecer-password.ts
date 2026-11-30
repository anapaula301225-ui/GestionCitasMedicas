import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-restablecer-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './restablecer-password.html',
  styleUrl: '../login/login.css'
})
export class RestablecerPasswordComponent {

  token = '';
  password = '';
  confirmar = '';
  verPassword = false;

  error = signal('');
  mensaje = signal('');
  cargando = signal(false);

  constructor(
    private authService: AuthService,
    route: ActivatedRoute
  ) {

    this.token = route.snapshot.queryParamMap.get('token') ?? '';

    if (!/^[a-f0-9]{64}$/.test(this.token)) {
      this.error.set('El enlace no es válido. Solicite uno nuevo.');
    }
  }

  cambiar(): void {

    this.error.set('');

    if (this.password.length < 8) {
      this.error.set('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (this.password !== this.confirmar) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    this.cargando.set(true);

    this.authService
      .restablecerPassword(this.token, this.password)
      .subscribe({

        next: (respuesta) => {
          this.mensaje.set(respuesta.mensaje);
          this.cargando.set(false);
        },

        error: (error) => {
          this.error.set(
            error.error?.mensaje ||
            'No se pudo cambiar la contraseña. Intente más tarde.'
          );
          this.cargando.set(false);
        }
      });
  }
}