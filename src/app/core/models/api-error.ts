export interface ProblemFieldError {
  pointer: string;
  detail: string;
}

export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: ProblemFieldError[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public override readonly cause?: unknown,
    public readonly errors?: ProblemFieldError[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null && 'error' in error) {
    const nested = (error as { error?: { detail?: unknown; message?: unknown; title?: unknown } })
      .error;
    for (const candidate of [nested?.detail, nested?.message, nested?.title]) {
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim();
      }
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
