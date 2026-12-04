import express, { NextFunction, Request, Response, Router } from 'express';
import { requireAuth, requireManager } from './middleware/auth.middleware';
import { sendProblem } from './problem-detail';
import { authRepository } from './repositories/auth.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createCoursesRouter } from './routes/courses.routes';
import { createSkillsRouter } from './routes/skills.routes';

export function createApiRouter(): Router {
  const router = Router();
  router.use(express.json({ limit: '100kb' }));

  router.use('/auth', createAuthRouter());

  router.use(requireAuth);
  router.get('/users', requireManager, (_req, res) => {
    res.json(authRepository.findAllUsers());
  });
  router.use(createCoursesRouter());
  router.use(createSkillsRouter());

  router.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    void _next;
    const bodyErr = err as { type?: string; status?: number } | null;
    if (
      bodyErr?.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && bodyErr?.status === 400)
    ) {
      sendProblem(res, 400, 'Malformed JSON request body', { instance: req.originalUrl });
      return;
    }
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      sendProblem(res, 413, 'Request body exceeds 100kb limit', { instance: req.originalUrl });
      return;
    }
    console.error('Unhandled API error:', err);
    sendProblem(res, 500, 'Internal server error', { instance: req.originalUrl });
  });

  return router;
}
