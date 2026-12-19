import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthenticationService } from '../../services/authentication.service';
import { ConfigurationService } from '../../services/configuration.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss']
})
export class LoginPage implements OnInit {
  loginForm!: FormGroup;
  errorMessage: string = '';
  isLoading: boolean = false;

  // URL dinámica del fondo de pantalla (con fallback a la ruta estática por defecto)
  loginBgUrl: string = 'img/portada2.jpg';

  constructor(
    private readonly fb: FormBuilder,
    private readonly authService: AuthenticationService,
    private readonly configService: ConfigurationService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });

    this.cargarFondoLogin();
  }

  private cargarFondoLogin(): void {
    this.configService.getSystemConfig().subscribe({
      next: (res) => {
        if (res.isSuccess && res.value && res.value.urlLoginImage) {
          this.loginBgUrl = res.value.urlLoginImage;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        console.error('Error al cargar la imagen de fondo del login:', err);
      }
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    const credentials = {
      email: this.loginForm.value.email,
      password: this.loginForm.value.password
    };

    this.authService.login(credentials).subscribe({
      next: (response) => {
        if (response.isSuccess && response.value) {
          const payload = response.value as unknown as Record<string, unknown>;
          const roleValue = String(
            payload['roleName'] ?? payload['role'] ?? localStorage.getItem('userRole') ?? ''
          );
          const nameValue = String(
            payload['fullName'] ?? payload['name'] ?? payload['userName'] ?? ''
          );

          // 1. Guarda la sesión completa para PermissionService / Sidebar / roleGuard
          this.authService.saveSession({
            ...response.value,
            roleName: roleValue,
            fullName: nameValue
          } as typeof response.value);

          // 2. Mantén compatibilidad con claves sueltas si otros módulos las leen
          if (response.value.token) {
            localStorage.setItem('token', response.value.token);
          }
          if (nameValue) {
            localStorage.setItem('userName', nameValue);
          }
          if (roleValue) {
            localStorage.setItem('userRole', roleValue);
          }

          this.router.navigate(['/admin/dashboard']);
        } else {
          this.errorMessage = response.errorMessage || 'No se pudo iniciar sesión.';
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.log('Error del servidor:', err.error);
        this.errorMessage = err.error?.errorMessage || 'Correo o contraseña incorrectos';

        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }
}