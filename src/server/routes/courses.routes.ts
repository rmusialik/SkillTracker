import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  computeCourseProgress,
  CourseChapter,
  CourseStatus,
  CourseTemplate,
  CreateCourseRequest,
  UpdateCourseRequest,
} from '../../app/core/models/course.model';
import { todayLocalIsoDate } from '../../app/shared/validators/date.validator';
import { AuthenticatedRequest, requireManager, requireUser } from '../middleware/auth.middleware';
import { sendProblem } from '../problem-detail';
import { authRepository } from '../repositories/auth.repository';
import { coursesRepository } from '../repositories/courses.repository';

function isValidFutureOrTodayDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    return false;
  }
  const today = todayLocalIsoDate();
  return value >= today;
}

export function createCoursesRouter(): Router {
  const router = Router();

  router.get('/courses', (req: AuthenticatedRequest, res) => {
    const currentUser = requireUser(req);
    const isTeamScope = req.query['scope'] === 'team';
    if (isTeamScope && currentUser.role !== 'manager') {
      sendProblem(res, 403, 'Forbidden: manager role required', { instance: req.originalUrl });
      return;
    }

    const courses = isTeamScope
      ? coursesRepository.findAllCourses()
      : coursesRepository.findCoursesByUserId(currentUser.id);
    res.json(courses);
  });

  router.post('/courses', (req: AuthenticatedRequest, res) => {
    const payload = req.body as Partial<CreateCourseRequest>;
    if (
      typeof payload.userId !== 'string' ||
      !payload.userId.trim() ||
      typeof payload.title !== 'string' ||
      payload.title.trim().length < 3 ||
      typeof payload.category !== 'string' ||
      !payload.category.trim() ||
      typeof payload.dueDate !== 'string' ||
      !payload.dueDate ||
      !Array.isArray(payload.chapters) ||
      payload.chapters.length === 0 ||
      payload.chapters.some((ch) => typeof ch?.title !== 'string' || ch.title.trim().length < 2)
    ) {
      sendProblem(res, 400, 'Missing or invalid required course fields or chapters', {
        instance: req.originalUrl,
      });
      return;
    }

    if (!authRepository.userExists(payload.userId)) {
      sendProblem(res, 404, 'Target user not found', { instance: req.originalUrl });
      return;
    }

    if (!isValidFutureOrTodayDate(payload.dueDate)) {
      sendProblem(res, 400, 'Due date must be a valid YYYY-MM-DD date today or later', {
        instance: req.originalUrl,
        errors: [{ pointer: '/dueDate', detail: 'Must be a valid YYYY-MM-DD date today or later' }],
      });
      return;
    }

    const currentUser = requireUser(req);
    const assigningToOther = payload.userId !== currentUser.id;
    if (assigningToOther && currentUser.role !== 'manager') {
      sendProblem(res, 403, 'Forbidden: only managers can assign courses to others', {
        instance: req.originalUrl,
      });
      return;
    }

    const batchId = randomUUID().slice(0, 8);
    const chapters: CourseChapter[] = payload.chapters.map((ch, idx) => ({
      id: `ch-${batchId}-${idx}`,
      title: ch.title.trim(),
      ...(typeof ch.durationMinutes === 'number' && ch.durationMinutes > 0
        ? { durationMinutes: Math.round(ch.durationMinutes) }
        : {}),
      completed: false,
    }));

    const created = coursesRepository.createCourse({
      userId: payload.userId,
      title: payload.title.trim(),
      category: payload.category.trim(),
      skillIds: Array.isArray(payload.skillIds) ? payload.skillIds : [],
      chapters,
      dueDate: payload.dueDate,
      assignedBy: assigningToOther ? currentUser.name : null,
    });

    res.status(201).json(created);
  });

  router.patch('/courses/:id', (req: AuthenticatedRequest, res) => {
    const existing = coursesRepository.findCourseById(String(req.params['id']));
    if (!existing) {
      sendProblem(res, 404, 'Course not found', { instance: req.originalUrl });
      return;
    }

    const currentUser = requireUser(req);
    if (existing.userId !== currentUser.id && currentUser.role !== 'manager') {
      sendProblem(res, 403, 'Forbidden', { instance: req.originalUrl });
      return;
    }

    const patch = req.body as UpdateCourseRequest;
    if (patch.chapters !== undefined) {
      if (
        !Array.isArray(patch.chapters) ||
        patch.chapters.length === 0 ||
        patch.chapters.some(
          (ch) =>
            typeof ch?.id !== 'string' ||
            !ch.id.trim() ||
            typeof ch.title !== 'string' ||
            ch.title.trim().length < 2 ||
            typeof ch.completed !== 'boolean' ||
            (ch.durationMinutes !== undefined &&
              (typeof ch.durationMinutes !== 'number' ||
                !Number.isFinite(ch.durationMinutes) ||
                ch.durationMinutes <= 0)),
        )
      ) {
        sendProblem(res, 400, 'Chapters must be a non-empty list with valid fields', {
          instance: req.originalUrl,
          errors: [{ pointer: '/chapters', detail: 'Must be non-empty with valid fields' }],
        });
        return;
      }
    }

    const chapters = patch.chapters ?? existing.chapters;
    const progress = computeCourseProgress(chapters);
    const status: CourseStatus =
      progress === 0 ? 'not-started' : progress === 100 ? 'completed' : 'in-progress';

    const updated = coursesRepository.updateCourseProgress(existing.id, chapters, progress, status);
    res.json(updated);
  });

  router.get('/course-templates', requireManager, (_req, res) => {
    res.json(coursesRepository.findAllTemplates());
  });

  router.post('/course-templates', requireManager, (req, res) => {
    const payload = req.body as Partial<Omit<CourseTemplate, 'id'>>;
    if (
      !payload.title?.trim() ||
      !payload.category?.trim() ||
      !Array.isArray(payload.chapters) ||
      payload.chapters.length === 0 ||
      payload.chapters.some((ch) => typeof ch?.title !== 'string' || ch.title.trim().length < 2)
    ) {
      sendProblem(res, 400, 'Title, category, and at least one valid chapter are required', {
        instance: req.originalUrl,
      });
      return;
    }

    const created = coursesRepository.createTemplate({
      title: payload.title.trim(),
      category: payload.category.trim(),
      skillIds: Array.isArray(payload.skillIds) ? payload.skillIds : [],
      chapters: payload.chapters,
    });

    res.status(201).json(created);
  });

  router.patch('/course-templates/:id', requireManager, (req, res) => {
    const id = String(req.params['id']);
    const payload = req.body as Partial<Omit<CourseTemplate, 'id'>>;
    if (
      !payload.title?.trim() ||
      !payload.category?.trim() ||
      !Array.isArray(payload.chapters) ||
      payload.chapters.length === 0 ||
      payload.chapters.some((ch) => typeof ch?.title !== 'string' || ch.title.trim().length < 2)
    ) {
      sendProblem(res, 400, 'Title, category, and at least one valid chapter are required', {
        instance: req.originalUrl,
      });
      return;
    }

    const updated = coursesRepository.updateTemplate(id, {
      title: payload.title.trim(),
      category: payload.category.trim(),
      skillIds: Array.isArray(payload.skillIds) ? payload.skillIds : [],
      chapters: payload.chapters,
    });

    if (!updated) {
      sendProblem(res, 404, 'Course template not found', { instance: req.originalUrl });
      return;
    }
    res.json(updated);
  });

  router.delete('/course-templates/:id', requireManager, (req, res) => {
    if (!coursesRepository.deleteTemplate(String(req.params['id']))) {
      sendProblem(res, 404, 'Course template not found', { instance: req.originalUrl });
      return;
    }
    res.status(204).end();
  });

  return router;
}
