import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { User } from '../models/user.model';
import { AuthService } from '../services/auth.service';
import { authGuard, roleGuard } from './auth.guard';

describe('authGuard & roleGuard', () => {
  const userSignal = signal<User | null>(null);
  const mockAuthService = {
    currentUser: userSignal.asReadonly(),
    isAuthenticated: () => userSignal() !== null,
  };

  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = {} as RouterStateSnapshot;

  beforeEach(() => {
    userSignal.set(null);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuthService }],
    });
  });

  it('authGuard redirects unauthenticated users to /login', () => {
    const result = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    const router = TestBed.inject(Router);
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('authGuard allows authenticated users', () => {
    userSignal.set({
      id: 'u-2',
      name: 'Samira',
      email: 'samira@company.dev',
      role: 'member',
      title: 'Backend Developer',
    });
    const result = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });

  it('roleGuard redirects member to /my-learning when manager role is required', () => {
    userSignal.set({
      id: 'u-2',
      name: 'Samira',
      email: 'samira@company.dev',
      role: 'member',
      title: 'Backend Developer',
    });
    const guard = roleGuard(['manager']);
    const result = TestBed.runInInjectionContext(() => guard(dummyRoute, dummyState));
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(result as UrlTree)).toBe('/my-learning');
  });

  it('roleGuard allows manager when manager role is required', () => {
    userSignal.set({
      id: 'u-1',
      name: 'Alex',
      email: 'alex.manager@company.dev',
      role: 'manager',
      title: 'Engineering Team Lead',
    });
    const guard = roleGuard(['manager']);
    const result = TestBed.runInInjectionContext(() => guard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });
});
