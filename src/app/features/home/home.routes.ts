import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';

export const touristAuthGuard: CanActivateFn = () => {
  const router = inject(Router);
  const raw = localStorage.getItem('tingogo_account');

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.idAccount === 'number' && parsed.idAccount > 0) {
        return true;
      }
    } catch {
      // Sesión inválida
    }
  }

  return router.createUrlTree(['/login']);
};

export const HOME_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home.page').then(m => m.HomePage)
  },
  {
    path: 'detail/:id',
    loadComponent: () => import('./pages/detail/detail.page').then(m => m.DetailPage)
  },
  {
    path: 'itinerary',
    canActivate: [touristAuthGuard],
    loadComponent: () => import('./pages/itinerary/itinerary.page').then(m => m.ItineraryPage)
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then(m => m.LoginPage)
  }
];