import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminRole, PermissionService } from '../services/permission.service';

export const roleGuard = (allowedRoles: AdminRole[]): CanActivateFn => {
  return () => {
    const permissions = inject(PermissionService);
    const router = inject(Router);

    const role = permissions.getCurrentRole();
    if (role === 'UNKNOWN' || role === 'TOURIST') {
      return router.createUrlTree(['/admin/login']);
    }

    if (allowedRoles.includes(role)) {
      return true;
    }

    return router.createUrlTree(['/admin/dashboard']);
  };
};