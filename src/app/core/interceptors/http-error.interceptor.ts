import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, retry, throwError, timeout, TimeoutError, timer } from 'rxjs';
import { ApiError, ProblemFieldError } from '../models/api-error';

const REQUEST_TIMEOUT_MS = 15_000;
const GET_RETRY_COUNT = 2;
const RETRY_BASE_DELAY_MS = 500;

function shouldRetryGet(method: string, error: unknown): boolean {
  if (method !== 'GET') {
    return false;
  }
  if (error instanceof TimeoutError) {
    return true;
  }
  if (error instanceof HttpErrorResponse) {
    return error.status === 0 || error.status >= 500;
  }
  return false;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof TimeoutError) {
    return new ApiError('Request timed out. Please try again.', 408, 'TIMEOUT', error);
  }
  if (error instanceof HttpErrorResponse) {
    const serverBody = error.error as {
      detail?: unknown;
      title?: unknown;
      message?: unknown;
      code?: unknown;
      type?: unknown;
      errors?: unknown;
    } | null;

    const rawMessage = serverBody?.detail ?? serverBody?.message ?? serverBody?.title;
    const serverMessage =
      typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : null;
    const code =
      typeof serverBody?.code === 'string'
        ? serverBody.code
        : typeof serverBody?.type === 'string'
          ? serverBody.type
          : undefined;
    const fieldErrors = Array.isArray(serverBody?.errors)
      ? (serverBody.errors as ProblemFieldError[]).filter(
          (item) =>
            typeof item === 'object' &&
            item !== null &&
            typeof item.pointer === 'string' &&
            typeof item.detail === 'string',
        )
      : undefined;

    if (error.status === 0) {
      return new ApiError(
        'Network error. Check your connection and try again.',
        0,
        'NETWORK_ERROR',
        error,
      );
    }
    if (error.status === 429) {
      return new ApiError(
        serverMessage ?? 'Too many requests. Please wait a moment and try again.',
        429,
        code ?? 'RATE_LIMITED',
        error,
        fieldErrors,
      );
    }
    if (error.status >= 500) {
      return new ApiError(
        serverMessage ?? 'Server error. Please try again later.',
        error.status,
        code ?? 'SERVER_ERROR',
        error,
        fieldErrors,
      );
    }
    return new ApiError(
      serverMessage ?? (error.message || 'Request failed.'),
      error.status,
      code,
      error,
      fieldErrors,
    );
  }
  if (error instanceof Error) {
    return new ApiError(error.message || 'Unexpected error.', 0, undefined, error);
  }
  return new ApiError('Unexpected error.', 0, undefined, error);
}

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }

  return next(req).pipe(
    timeout(REQUEST_TIMEOUT_MS),
    retry({
      count: GET_RETRY_COUNT,
      delay: (err, attempt) =>
        shouldRetryGet(req.method, err)
          ? timer(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1))
          : throwError(() => err),
    }),
    catchError((err: unknown) => throwError(() => toApiError(err))),
  );
};
