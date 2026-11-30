import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class LoginComponent {

  dni = '';
  password = '';
  error = '';
  cargando = false;
  verPassword = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  iniciarSesion(): void {

    this.error = '';

    if (!this.dni || !this.password) {
      this.error = 'Ingrese su DNI y contraseña.';
      return;
    }

    this.cargando = true;

    this.authService.login(this.dni, this.password).subscribe({
      next: (respuesta) => {

        this.authService.guardarSesion(respuesta);

        this.cargando = false;

        this.router.navigate(['/dashboard']);
      },

      error: (error) => {
        console.error('Error de login:', error);

        this.error =
          error.error?.mensaje ||
          'No se pudo iniciar sesión. Verifique sus datos.';

        this.cargando = false;
      }
    });
  }
}