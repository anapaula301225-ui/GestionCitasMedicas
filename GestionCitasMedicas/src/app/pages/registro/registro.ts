import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './registro.html',
  styleUrl: './registro.css'
})
export class RegistroComponent {

  dni = '';
  nombre = '';
  apellido = '';
  correo = '';
  telefono = '';
  fecha_nacimiento = '';
  password = '';
  confirmarPassword = '';

  error = '';
  exito = '';
  cargando = false;

  verPassword = false;
  verConfirmarPassword = false;

  readonly currentYear = new Date().getFullYear();

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  registrar(): void {
    this.error = '';
    this.exito = '';

    // Validar campos obligatorios
    if (
      !this.dni ||
      !this.nombre ||
      !this.apellido ||
      !this.correo ||
      !this.fecha_nacimiento ||
      !this.password ||
      !this.confirmarPassword
    ) {
      this.error = 'Complete todos los campos obligatorios.';
      return;
    }

    // Validar DNI
    if (!/^\d{8}$/.test(this.dni.trim())) {
      this.error = 'El DNI debe tener exactamente 8 dígitos.';
      return;
    }

    // Validar contraseña
    if (this.password.length < 8) {
      this.error = 'La contraseña debe tener al menos 8 caracteres.';
      return;
    }

    // Confirmar contraseña
    if (this.password !== this.confirmarPassword) {
      this.error = 'Las contraseñas no coinciden.';
      return;
    }

    // Validar correo
    if (!this.validarCorreo(this.correo)) {
      this.error = 'Ingrese un correo electrónico válido.';
      return;
    }

    this.cargando = true;

    this.authService.registrar({
      dni: this.dni,
      nombre: this.nombre,
      apellido: this.apellido,
      correo: this.correo,
      password: this.password,
      telefono: this.telefono,
      fecha_nacimiento: this.fecha_nacimiento
    }).subscribe({

      next: (respuesta) => {

        console.log('Registro exitoso:', respuesta);

        this.cargando = false;

        this.exito =
          'Cuenta creada correctamente. Ahora puede iniciar sesión.';

        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 1800);
      },

      error: (error) => {

        console.error('Error de registro:', error);

        this.cargando = false;

        this.error =
          error.error?.mensaje ||
          'No se pudo crear la cuenta. Inténtelo nuevamente.';
      }

    });
  }

  private validarCorreo(correo: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      correo.trim()
    );
  }
}