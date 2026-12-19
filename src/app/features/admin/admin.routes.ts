import { Routes } from '@angular/router';
import { adminAuthGuard } from '../../core/guards/admin-auth.guard';
import { roleGuard } from '../../core/guards/role.guard';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then(m => m.LoginPage)
  },
  {
    path: '',
    canActivate: [adminAuthGuard], // 🔐 Protegemos todas las rutas bajo /admin con nuestro guard
    loadComponent: () => import('../../layouts/admin/admin.layout').then(m => m.AdminLayout),
    children: [
      {
        path: 'dashboard',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/dashboard/dashboard.page').then(m => m.DashboardPage)
      },
      {
        path: 'workers',
        canActivate: [roleGuard(['SUPER_ADMIN'])],
        loadComponent: () => import('./pages/workers/workers.page').then(m => m.WorkersPage)
      },
      {
        path: 'place',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/place/place.page').then(m => m.PlacePage),
      },
      {
        path: 'place/edit/:id',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR'])],
        loadComponent: () => import('./pages/edit-place/edit-place.page').then(m => m.EditPlacePage)
      },
      {
        path: 'place/detail/:id',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/detail-place/detail-place.page').then(m => m.DetailPlacePage)
      },
      {
        path: 'place/new-place',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR'])],
        loadComponent: () => import('./pages/new-place/new-place.page').then(m => m.NewPlacePage)
      },
      {
        path: 'reviews',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/reviews/reviews.page').then(m => m.ReviewsPage)
      },
      {
        path: 'configuration',
        canActivate: [roleGuard(['SUPER_ADMIN'])],
        loadComponent: () => import('./pages/configuration/configuration.page').then(m => m.ConfigurationPage)
      },
      {
        path: 'itinerary',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/itinerary/itinerary.page').then(m => m.ItineraryPage)
      },
      {
        path: 'publicity',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () => import('./pages/publicity/publicity.page').then(m => m.PublicityPage)
      },
      {
        path: 'publicity/new',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR'])],
        loadComponent: () =>
          import('./pages/new-publicity/new-publicity.page').then(m => m.NewPublicityPage)
      },
      {
        path: 'publicity/edit/:id',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR'])],
        loadComponent: () =>
          import('./pages/edit-publicity/edit-publicity.page').then(m => m.EditPublicityPage)
      },
      {
        path: 'publicity/detail/:id',
        canActivate: [roleGuard(['SUPER_ADMIN', 'EDITOR', 'SUPPORT'])],
        loadComponent: () =>
          import('./pages/detail-publicity/detail-publicity.page').then(m => m.DetailPublicityPage)
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  }
];