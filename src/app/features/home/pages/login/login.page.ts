import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthenticationService } from '../../../admin/services/authentication.service';
import { LoginResponseDto, RegisterRequestDto } from '../../../admin/models/authentication.model';

@Component({
  selector: 'app-login.page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss']
})
export class LoginPage {
  modoRegistro: boolean = false;
  cargando: boolean = false;
  mensajeError: string = '';
  mensajeExito: string = '';

  loginData = {
    email: '',
    password: ''
  };

  registerData = {
    dni: '',
    name: '',
    email: '',
    password: ''
  };

  private readonly TURISTA_ROLE_ID = 4;
  private readonly ACTIVO_STATE_ID = 1;

  constructor(
    private readonly authService: AuthenticationService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) { }

  cambiarModo(registro: boolean): void {
    this.modoRegistro = registro;
    this.mensajeError = '';
    this.mensajeExito = '';
  }

  private guardarSesion(data: LoginResponseDto): void {
    localStorage.setItem('tingogo_account', JSON.stringify(data));
  }

  onLogin(): void {
    this.mensajeError = '';
    this.mensajeExito = '';

    if (!this.loginData.email.trim() || !this.loginData.password.trim()) {
      this.mensajeError = 'Ingresa tu correo electrónico y contraseña.';
      return;
    }

    this.cargando = true;
    this.authService.login({
      email: this.loginData.email.trim(),
      password: this.loginData.password
    }).subscribe({
      next: (res) => {
        const payload = (res as { data?: LoginResponseDto; value?: LoginResponseDto })?.data
          ?? (res as { value?: LoginResponseDto })?.value;

        if (res.isSuccess && payload && payload.isSuccess) {
          this.guardarSesion(payload);
          this.cargando = false;
          this.cdr.detectChanges();
          this.router.navigate(['/itinerary']);
        } else {
          this.mensajeError = payload?.message || res.errorMessage || 'Credenciales inválidas.';
          this.cargando = false;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        console.error('Error al iniciar sesión:', err);
        this.mensajeError = err?.error?.errorMessage || err?.error?.message || 'No se pudo iniciar sesión.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  onRegister(): void {
    this.mensajeError = '';
    this.mensajeExito = '';

    const dni = this.registerData.dni.trim();
    const name = this.registerData.name.trim();
    const email = this.registerData.email.trim();
    const password = this.registerData.password;

    if (!dni || !name || !email || !password) {
      this.mensajeError = 'Completa todos los campos para crear tu cuenta.';
      return;
    }

    if (dni.length < 8) {
      this.mensajeError = 'El DNI debe tener al menos 8 caracteres.';
      return;
    }

    const dto: RegisterRequestDto = {
      dni,
      name,
      email,
      password,
      idRole: this.TURISTA_ROLE_ID,
      idAccountState: this.ACTIVO_STATE_ID
    };

    this.cargando = true;
    this.authService.registerUser(dto).subscribe({
      next: (res) => {
        if (res.isSuccess) {
          // Iniciar sesión automáticamente con la cuenta recién creada
          this.authService.login({ email, password }).subscribe({
            next: (loginRes) => {
              const payload = (loginRes as { data?: LoginResponseDto; value?: LoginResponseDto })?.data
                ?? (loginRes as { value?: LoginResponseDto })?.value;

              this.cargando = false;
              if (loginRes.isSuccess && payload && payload.isSuccess) {
                this.guardarSesion(payload);
                this.cdr.detectChanges();
                this.router.navigate(['/itinerary']);
              } else {
                this.mensajeExito = 'Cuenta creada con éxito. Ahora puedes iniciar sesión.';
                this.modoRegistro = false;
                this.loginData.email = email;
                this.cdr.detectChanges();
              }
            },
            error: () => {
              this.cargando = false;
              this.mensajeExito = 'Cuenta creada con éxito. Ahora puedes iniciar sesión.';
              this.modoRegistro = false;
              this.loginData.email = email;
              this.cdr.detectChanges();
            }
          });
        } else {
          this.mensajeError = res.errorMessage || 'No se pudo crear la cuenta (verifica si el correo o DNI ya existen).';
          this.cargando = false;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        console.error('Error al registrar turista:', err);
        this.mensajeError = err?.error?.errorMessage || err?.error?.message || 'Error al registrar la cuenta.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }


}