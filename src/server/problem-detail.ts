import { Response } from 'express';
import { ProblemDetail, ProblemFieldError } from '../app/core/models/api-error';

const STATUS_DEFAULTS: Record<number, { type: string; title: string }> = {
  400: { type: 'https://skilltrack.local/errors/validation', title: 'Bad Request' },
  401: { type: 'https://skilltrack.local/errors/unauthorized', title: 'Unauthorized' },
  403: { type: 'https://skilltrack.local/errors/forbidden', title: 'Forbidden' },
  404: { type: 'https://skilltrack.local/errors/not-found', title: 'Not Found' },
  413: { type: 'https://skilltrack.local/errors/payload-too-large', title: 'Payload Too Large' },
  429: { type: 'https://skilltrack.local/errors/rate-limited', title: 'Too Many Requests' },
  500: { type: 'https://skilltrack.local/errors/internal-error', title: 'Internal Server Error' },
};

export function sendProblem(
  res: Response,
  status: number,
  detail: string,
  options?: {
    type?: string;
    title?: string;
    instance?: string;
    errors?: ProblemFieldError[];
  },
): void {
  const defaults = STATUS_DEFAULTS[status] ?? {
    type: 'about:blank',
    title: 'Request Error',
  };

  const body: ProblemDetail = {
    type: options?.type ?? defaults.type,
    title: options?.title ?? defaults.title,
    status,
    detail,
    ...(options?.instance ? { instance: options.instance } : {}),
    ...(options?.errors?.length ? { errors: options.errors } : {}),
  };

  res.status(status).type('application/problem+json').json(body);
}
