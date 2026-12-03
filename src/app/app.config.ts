import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { httpErrorInterceptor } from './core/interceptors/http-error.interceptor';
import { AuthService } from './core/services/auth.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(),
    // authInterceptor stays inner so it sees raw 401s before httpErrorInterceptor wraps them
    provideHttpClient(withInterceptors([httpErrorInterceptor, authInterceptor])),
    // Restore cookie session before guards run so refreshes don't flash /login
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
