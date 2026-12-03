import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  const authReq = req.url.startsWith('/api/') ? req.clone({ withCredentials: true }) : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !req.url.endsWith('/api/auth/login') &&
        !req.url.endsWith('/api/auth/logout') &&
        !req.url.endsWith('/api/auth/session')
      ) {
        authService.logout(false);
      }
      return throwError(() => error);
    }),
  );
};
