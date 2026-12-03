import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let logoutSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    logoutSpy = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { logout: logoutSpy } },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds withCredentials to /api/ requests', () => {
    http.get('/api/courses').subscribe();

    const req = httpMock.expectOne('/api/courses');
    expect(req.request.withCredentials).toBe(true);
    req.flush([]);
  });

  it('does not add withCredentials to non-/api/ requests', () => {
    http.get('/assets/config.json').subscribe();

    const req = httpMock.expectOne('/assets/config.json');
    expect(req.request.withCredentials).toBe(false);
    req.flush({});
  });

  it('calls AuthService.logout(false) and rethrows on 401 from protected /api/ endpoints', () => {
    let errorStatus: number | undefined;
    http.get('/api/courses').subscribe({
      error: (err: { status?: number }) => {
        errorStatus = err.status;
      },
    });

    const req = httpMock.expectOne('/api/courses');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy).toHaveBeenCalledWith(false);
    expect(errorStatus).toBe(401);
  });

  it('does not call AuthService.logout on 401 from /api/auth/login', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });

    const req = httpMock.expectOne('/api/auth/login');
    req.flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).not.toHaveBeenCalled();
  });

  it('does not call AuthService.logout on 401 from /api/auth/logout', () => {
    http.post('/api/auth/logout', {}).subscribe({ error: () => undefined });

    const req = httpMock.expectOne('/api/auth/logout');
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).not.toHaveBeenCalled();
  });

  it('does not call AuthService.logout on 401 from /api/auth/session', () => {
    http.get('/api/auth/session').subscribe({ error: () => undefined });

    const req = httpMock.expectOne('/api/auth/session');
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).not.toHaveBeenCalled();
  });

  it('does not call AuthService.logout on non-401 errors', () => {
    http.get('/api/courses').subscribe({ error: () => undefined });

    const req = httpMock.expectOne('/api/courses');
    req.flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    expect(logoutSpy).not.toHaveBeenCalled();
  });
});
