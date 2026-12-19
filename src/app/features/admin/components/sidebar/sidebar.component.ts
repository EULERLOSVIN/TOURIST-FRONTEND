import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthenticationService } from '../../services/authentication.service';
import { PermissionService } from '../../../../core/services/permission.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthenticationService);
  readonly permissions = inject(PermissionService);

  private readonly session = this.authService.getSession() as Record<string, unknown> | null;

  readonly displayName = String(
    this.session?.['fullName'] ??
    this.session?.['userName'] ??
    this.session?.['name'] ??
    localStorage.getItem('userName') ??
    'Usuario'
  );

  readonly roleLabel = String(
    this.session?.['roleName'] ??
    this.session?.['role'] ??
    localStorage.getItem('userRole') ??
    'Sin rol'
  );

  readonly avatarLetter = this.displayName.trim().charAt(0).toUpperCase() || 'U';

  cerrarSesion(): void {
    console.log('Efectuando cierre de sesión administrativo...');

    this.authService.logout().subscribe({
      next: () => {
        this.limpiarSesionLocal();
      },
      error: (err) => {
        console.error('Error al notificar el logout al servidor:', err);
        this.limpiarSesionLocal();
      }
    });
  }

  private limpiarSesionLocal(): void {
    this.authService.clearSession(); // Limpia 'tingogo_account'
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    localStorage.removeItem('userRole');

    this.router.navigate(['/admin/login']);
  }
}