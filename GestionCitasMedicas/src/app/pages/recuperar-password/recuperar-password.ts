import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-recuperar-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './recuperar-password.html',
  styleUrl: '../login/login.css'
})
export class RecuperarPasswordComponent {

  correo = '';

  error = signal('');
  mensaje = signal('');
  cargando = signal(false);

  constructor(private authService: AuthService) {}

  enviar(): void {

    this.error.set('');

    const correo = this.correo.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      this.error.set('Ingrese un correo electrónico válido.');
      return;
    }

    this.cargando.set(true);

    this.authService.olvidePassword(correo).subscribe({

      next: (respuesta) => {
        this.mensaje.set(respuesta.mensaje);
        this.cargando.set(false);
      },

      error: (error) => {
        this.error.set(
          error.error?.mensaje ||
          'No se pudo procesar la solicitud. Intente más tarde.'
        );
        this.cargando.set(false);
      }
    });
  }
}