import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthBaseService } from '../services/auth.base.service';
import { map, take } from 'rxjs/operators';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthBaseService);
  const router = inject(Router);

  return authService.getCurrentUser().pipe(
    take(1),
    map(user => {
      if (user) {
        return true;
      }
      // Redirect to login if not authenticated
      return router.createUrlTree(['/login']);
    })
  );
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthBaseService);
  const router = inject(Router);

  return authService.isAdmin().pipe(
    take(1),
    map(isAdmin => {
      if (isAdmin) {
        return true;
      }
      // Redirect to home if not admin
      return router.createUrlTree(['/']);
    })
  );
};
