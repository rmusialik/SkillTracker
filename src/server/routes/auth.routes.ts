import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { LoginRequest, User } from '../../app/core/models/user.model';
import { verifyPassword } from '../db';
import {
  clearFailedLogins,
  clearSessionCookie,
  getRequestToken,
  loginRateLimiter,
  recordFailedLogin,
  resolveActiveUser,
  SESSION_TTL_MS,
  setSessionCookie,
} from '../middleware/auth.middleware';
import { sendProblem } from '../problem-detail';
import { authRepository } from '../repositories/auth.repository';

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/session', (req, res) => {
    const token = getRequestToken(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    const user = resolveActiveUser(token);
    if (!user) {
      clearSessionCookie(req, res);
    }
    res.json({ user });
  });

  router.post('/login', loginRateLimiter, (req, res) => {
    const { email, password } = req.body as Partial<LoginRequest>;
    if (!email || !password) {
      const errors = [
        ...(!email ? [{ pointer: '/email', detail: 'Email is required' }] : []),
        ...(!password ? [{ pointer: '/password', detail: 'Password is required' }] : []),
      ];
      sendProblem(res, 400, 'Email and password are required', {
        instance: req.originalUrl,
        errors,
      });
      return;
    }

    const record = authRepository.findUserByEmail(email);
    if (!record || !verifyPassword(password, record.password_hash)) {
      recordFailedLogin(req);
      sendProblem(res, 401, 'Invalid email or password', { instance: req.originalUrl });
      return;
    }

    clearFailedLogins(req);
    const nowIso = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    authRepository.pruneExpiredSessions(nowIso);

    const token = randomUUID();
    authRepository.createSession(token, record.id, nowIso, expiresAtIso);
    setSessionCookie(req, res, token);

    const user: User = {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      title: record.title,
    };

    res.json({ user });
  });

  router.post('/logout', (req, res) => {
    const token = getRequestToken(req);
    if (token) {
      authRepository.deleteSession(token);
    }
    clearSessionCookie(req, res);
    res.status(204).end();
  });

  return router;
}
