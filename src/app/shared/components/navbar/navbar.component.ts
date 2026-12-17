import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

interface SesionTurista {
  idAccount?: number;
  name?: string;
  role?: string;
  token?: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {
  constructor(private readonly router: Router) {}

  get sesionActiva(): SesionTurista | null {
    const raw = localStorage.getItem('tingogo_account');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as SesionTurista;
      if (parsed && typeof parsed.idAccount === 'number' && parsed.idAccount > 0) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  irAItinerario(event: Event): void {
    event.preventDefault();
    if (this.sesionActiva) {
      this.router.navigate(['/itinerary']);
    } else {
      this.router.navigate(['/login']);
    }
  }

 cerrarSesionTurista(): void {
  localStorage.removeItem('tingogo_account');
  this.router.navigate(['/login']);
  }
}