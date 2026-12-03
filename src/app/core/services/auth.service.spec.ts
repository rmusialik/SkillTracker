import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { LoginResponse } from '../models/user.model';
import { AuthService } from './auth.service';
import { CourseService } from './course.service';
import { SkillsService } from './skills.service';
import { TeamService } from './team.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts unauthenticated initially', () => {
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(service.isManager()).toBe(false);
  });

  it('restores session from server cookie via /api/auth/session', () => {
    const mockUser = {
      id: 'u-1',
      name: 'Alex Rivera',
      email: 'alex.manager@company.dev',
      role: 'manager' as const,
      title: 'Engineering Team Lead',
    };

    service.restoreSession().subscribe();

    const req = httpMock.expectOne('/api/auth/session');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ user: mockUser });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.isManager()).toBe(true);
    expect(service.currentUser()).toEqual(mockUser);
  });

  it('updates user signals on login without storing tokens in localStorage', () => {
    const mockResponse: LoginResponse = {
      user: {
        id: 'u-1',
        name: 'Alex Rivera',
        email: 'alex.manager@company.dev',
        role: 'manager',
        title: 'Engineering Team Lead',
      },
    };

    service
      .login({ email: 'alex.manager@company.dev', password: 'FrontendAcademy2026' })
      .subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush(mockResponse);

    expect(service.isAuthenticated()).toBe(true);
    expect(service.isManager()).toBe(true);
    expect(localStorage.getItem('course_tracker_session')).toBeNull();
  });

  it('clears session, resets feature stores, notifies server logout, and navigates to /login', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const courseResetSpy = vi.spyOn(TestBed.inject(CourseService), 'reset');
    const skillsResetSpy = vi.spyOn(TestBed.inject(SkillsService), 'reset');
    const teamResetSpy = vi.spyOn(TestBed.inject(TeamService), 'reset');

    service.logout();

    const req = httpMock.expectOne('/api/auth/logout');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.isAuthenticated()).toBe(false);
    expect(courseResetSpy).toHaveBeenCalledTimes(1);
    expect(skillsResetSpy).toHaveBeenCalledTimes(1);
    expect(teamResetSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('returns null without failing when /api/auth/session errors', () => {
    let result: unknown;
    service.restoreSession().subscribe((user) => {
      result = user;
    });

    const req = httpMock.expectOne('/api/auth/session');
    req.flush({ message: 'Server down' }, { status: 500, statusText: 'Server Error' });

    expect(result).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('skips /api/auth/session HTTP call on server platform', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    const serverAuth = TestBed.inject(AuthService);
    const serverHttpMock = TestBed.inject(HttpTestingController);

    let result: unknown;
    serverAuth.restoreSession().subscribe((user) => {
      result = user;
    });

    serverHttpMock.expectNone('/api/auth/session');
    expect(result).toBeNull();
    serverHttpMock.verify();
  });
});
