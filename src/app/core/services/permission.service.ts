import { Injectable, inject } from '@angular/core';
import { AuthenticationService } from '../../features/admin/services/authentication.service';

export type AdminRole = 'SUPER_ADMIN' | 'EDITOR' | 'SUPPORT' | 'TOURIST' | 'UNKNOWN';

export type AdminPermission =
  | 'view_dashboard'
  | 'manage_workers'
  | 'view_places'
  | 'edit_places'
  | 'delete_places'
  | 'moderate_reviews'
  | 'view_itineraries'
  | 'view_publicity'
  | 'edit_publicity'
  | 'manage_config';

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  SUPER_ADMIN: new Set([
    'view_dashboard',
    'manage_workers',
    'view_places',
    'edit_places',
    'delete_places',
    'moderate_reviews',
    'view_itineraries',
    'view_publicity',
    'edit_publicity',
    'manage_config',
  ]),
  EDITOR: new Set([
    'view_dashboard',
    'view_places',
    'edit_places',
    'delete_places',
    'moderate_reviews',
    'view_itineraries',
    'view_publicity',
    'edit_publicity',
  ]),
  SUPPORT: new Set([
    'view_dashboard',
    'view_places',
    'moderate_reviews',
    'view_itineraries',
    'view_publicity',
  ]),
  TOURIST: new Set(),
  UNKNOWN: new Set(),
};

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly auth = inject(AuthenticationService);

  getCurrentRole(): AdminRole {
    const session = this.auth.getSession() as Record<string, unknown> | null;
    const raw = String(session?.['roleName'] ?? session?.['role'] ?? '')
      .trim()
      .toLowerCase();

    if (raw.includes('super')) return 'SUPER_ADMIN';
    if (raw.includes('editor')) return 'EDITOR';
    if (raw.includes('soporte') || raw.includes('support')) return 'SUPPORT';
    if (raw.includes('turista') || raw.includes('tourist')) return 'TOURIST';
    return 'UNKNOWN';
  }

  can(permission: AdminPermission): boolean {
    return ROLE_PERMISSIONS[this.getCurrentRole()].has(permission);
  }

  hasAnyRole(roles: AdminRole[]): boolean {
    return roles.includes(this.getCurrentRole());
  }
}