import { NextFunction, Request, Response } from 'express';
import { User } from '../../app/core/models/user.model';
import { sendProblem } from '../problem-detail';
import { authRepository } from '../repositories/auth.repository';

export interface AuthenticatedRequest extends Request {
  currentUser?: User;
}

export const SESSION_COOKIE_NAME = 'skilltrack_session';
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 30 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.get('x-forwarded-proto') === 'https';
}

export function getRequestToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const eqIndex = part.indexOf('=');
      if (eqIndex > 0 && part.slice(0, eqIndex).trim() === SESSION_COOKIE_NAME) {
        return decodeURIComponent(part.slice(eqIndex + 1).trim());
      }
    }
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length);
  }
  return null;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
  });
}

export function resolveActiveUser(token: string): User | null {
  return authRepository.findActiveSessionUser(token, Date.now());
}

export function loginRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (entry && entry.resetAt <= now) {
    loginAttempts.delete(key);
  } else if (entry && entry.count >= LOGIN_MAX_ATTEMPTS) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    sendProblem(res, 429, 'Too many login attempts. Please try again later.', {
      instance: req.originalUrl,
    });
    return;
  }

  next();
}

export function recordFailedLogin(req: Request): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const existing = loginAttempts.get(key);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function clearFailedLogins(req: Request): void {
  loginAttempts.delete(req.ip || 'unknown');
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = getRequestToken(req);
  if (!token) {
    sendProblem(res, 401, 'Unauthorized', { instance: req.originalUrl });
    return;
  }

  const user = resolveActiveUser(token);
  if (!user) {
    clearSessionCookie(req, res);
    sendProblem(res, 401, 'Invalid or expired session', { instance: req.originalUrl });
    return;
  }

  req.currentUser = user;
  next();
}

export function requireManager(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (req.currentUser?.role !== 'manager') {
    sendProblem(res, 403, 'Forbidden: manager role required', { instance: req.originalUrl });
    return;
  }
  next();
}

export function requireUser(req: AuthenticatedRequest): User {
  if (!req.currentUser) {
    throw new Error('Authenticated user missing from request context');
  }
  return req.currentUser;
}
