import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApiError } from '../models/api-error';
import { httpErrorInterceptor } from './http-error.interceptor';

describe('httpErrorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([httpErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('maps 4xx HttpErrorResponse into ApiError without retrying', () => {
    let caught: unknown;
    http.get('/api/courses').subscribe({
      error: (err: unknown) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/courses');
    req.flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(403);
    expect((caught as ApiError).message).toBe('Forbidden');
  });

  it('retries GET requests on transient 5xx failures and succeeds', () => {
    let result: unknown;
    http.get('/api/skills').subscribe((res) => {
      result = res;
    });

    const req1 = httpMock.expectOne('/api/skills');
    req1.flush('Down', { status: 503, statusText: 'Service Unavailable' });

    vi.advanceTimersByTime(500);
    const req2 = httpMock.expectOne('/api/skills');
    req2.flush({ ok: true });

    expect(result).toEqual({ ok: true });
  });

  it('does not retry POST requests on 5xx failures', () => {
    let caught: unknown;
    http.post('/api/courses', { title: 'Test' }).subscribe({
      error: (err: unknown) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/courses');
    req.flush({ message: 'Server error' }, { status: 500, statusText: 'Internal Server Error' });

    vi.advanceTimersByTime(2000);
    httpMock.expectNone('/api/courses');

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(500);
  });

  it('maps RFC 9457 ProblemDetail responses including field errors into ApiError', () => {
    let caught: unknown;
    http.post('/api/courses', {}).subscribe({
      error: (err: unknown) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/courses');
    req.flush(
      {
        type: 'https://skilltrack.local/errors/validation',
        title: 'Bad Request',
        status: 400,
        detail: 'Due date must be today or later',
        errors: [{ pointer: '/dueDate', detail: 'Past date is not allowed' }],
      },
      {
        status: 400,
        statusText: 'Bad Request',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );

    expect(caught).toBeInstanceOf(ApiError);
    const apiErr = caught as ApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.message).toBe('Due date must be today or later');
    expect(apiErr.code).toBe('https://skilltrack.local/errors/validation');
    expect(apiErr.errors).toEqual([{ pointer: '/dueDate', detail: 'Past date is not allowed' }]);
  });
});
