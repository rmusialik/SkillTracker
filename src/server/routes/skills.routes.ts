import { Router } from 'express';
import {
  CreateRolePresetRequest,
  SkillLevel,
  UpdateSkillRequest,
} from '../../app/core/models/skill.model';
import { AuthenticatedRequest, requireManager, requireUser } from '../middleware/auth.middleware';
import { sendProblem } from '../problem-detail';
import { authRepository } from '../repositories/auth.repository';
import { skillsRepository } from '../repositories/skills.repository';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function createSkillsRouter(): Router {
  const router = Router();

  router.get('/skills', (req: AuthenticatedRequest, res) => {
    const currentUser = requireUser(req);
    const definitions = skillsRepository.findAllDefinitions();
    const memberSkills =
      currentUser.role === 'manager'
        ? skillsRepository.findAllMemberSkills()
        : skillsRepository.findMemberSkillsByUserId(currentUser.id);
    const presets = skillsRepository.findAllRolePresets();

    res.json({ definitions, memberSkills, presets });
  });

  router.patch('/skills', (req: AuthenticatedRequest, res) => {
    const currentUser = requireUser(req);
    const { userId, skillId, level } = req.body as Partial<UpdateSkillRequest>;
    if (
      typeof userId !== 'string' ||
      !userId.trim() ||
      typeof skillId !== 'string' ||
      !skillId.trim() ||
      typeof level !== 'number' ||
      !Number.isInteger(level) ||
      level < 0 ||
      level > 10
    ) {
      sendProblem(res, 400, 'Invalid skill update payload', { instance: req.originalUrl });
      return;
    }

    if (userId !== currentUser.id && currentUser.role !== 'manager') {
      sendProblem(res, 403, 'Forbidden: you can only update your own skills', {
        instance: req.originalUrl,
      });
      return;
    }

    if (!authRepository.userExists(userId) || !skillsRepository.skillExists(skillId)) {
      sendProblem(res, 404, 'User or skill not found', { instance: req.originalUrl });
      return;
    }

    res.json(skillsRepository.upsertMemberSkill(userId, skillId, level as SkillLevel));
  });

  router.post('/skills', requireManager, (req, res) => {
    const { name, categories } = req.body as { name?: string; categories?: string[] };
    const cleanCats = Array.isArray(categories)
      ? categories.map((c) => c.trim()).filter(Boolean)
      : [];
    if (!name?.trim() || cleanCats.length === 0) {
      sendProblem(res, 400, 'Skill name and at least one category are required', {
        instance: req.originalUrl,
      });
      return;
    }

    res.status(201).json(skillsRepository.createSkill(name.trim(), cleanCats));
  });

  router.patch('/skills/:id', requireManager, (req, res) => {
    const id = String(req.params['id']);
    const { name, categories } = req.body as { name?: string; categories?: string[] };
    const cleanCats = Array.isArray(categories)
      ? categories.map((c) => c.trim()).filter(Boolean)
      : [];
    if (!name?.trim() || cleanCats.length === 0) {
      sendProblem(res, 400, 'Skill name and at least one category are required', {
        instance: req.originalUrl,
      });
      return;
    }

    const updated = skillsRepository.updateSkill(id, name.trim(), cleanCats);
    if (!updated) {
      sendProblem(res, 404, 'Skill not found', { instance: req.originalUrl });
      return;
    }
    res.json(updated);
  });

  router.delete('/skills/:id', requireManager, (req, res) => {
    if (!skillsRepository.deleteSkill(String(req.params['id']))) {
      sendProblem(res, 404, 'Skill not found', { instance: req.originalUrl });
      return;
    }
    res.status(204).end();
  });

  router.get('/tags', (_req, res) => {
    res.json(skillsRepository.findAllTags());
  });

  router.post('/tags', requireManager, (req, res) => {
    const { name, skillIds } = req.body as { name?: string; skillIds?: string[] };
    const cleanName = name?.trim();
    if (!cleanName) {
      sendProblem(res, 400, 'Tag name is required', {
        instance: req.originalUrl,
        errors: [{ pointer: '/name', detail: 'Tag name is required' }],
      });
      return;
    }

    const targetIds = Array.isArray(skillIds) ? skillIds : [];
    skillsRepository.createTagAndAttach(cleanName, targetIds);
    res.status(201).json({ name: cleanName });
  });

  router.delete('/tags/:name', requireManager, (req, res) => {
    const tagName = String(req.params['name']);
    if (!skillsRepository.deleteTagCascade(tagName)) {
      sendProblem(res, 404, 'Tag not found', { instance: req.originalUrl });
      return;
    }
    res.status(204).end();
  });

  router.post('/skill-presets', requireManager, (req, res) => {
    const payload = req.body as Partial<CreateRolePresetRequest>;
    const hasInvalidReq =
      !Array.isArray(payload.requirements) ||
      payload.requirements.length === 0 ||
      payload.requirements.some(
        (r) =>
          typeof r?.skillId !== 'string' ||
          !r.skillId.trim() ||
          typeof r.targetLevel !== 'number' ||
          !Number.isInteger(r.targetLevel) ||
          r.targetLevel < 1 ||
          r.targetLevel > 10,
      );

    if (!payload.name?.trim() || hasInvalidReq) {
      sendProblem(
        res,
        400,
        'Preset name and valid requirements (skillId + integer targetLevel 1-10) are required',
        {
          instance: req.originalUrl,
          errors: [
            { pointer: '/requirements', detail: 'Each requirement needs skillId and level 1-10' },
          ],
        },
      );
      return;
    }

    const created = skillsRepository.createRolePreset(
      payload.name.trim(),
      payload.requirements ?? [],
    );
    if (!created) {
      sendProblem(res, 400, 'At least one existing skill requirement is required', {
        instance: req.originalUrl,
        errors: [{ pointer: '/requirements', detail: 'No matching skill IDs found' }],
      });
      return;
    }

    res.status(201).json(created);
  });

  router.get('/heatmap-presets', (req: AuthenticatedRequest, res) => {
    res.json(skillsRepository.findHeatmapPresetsByUserId(requireUser(req).id));
  });

  router.post('/heatmap-presets', (req: AuthenticatedRequest, res) => {
    const userId = requireUser(req).id;
    if (skillsRepository.countHeatmapPresetsByUserId(userId) >= 3) {
      sendProblem(res, 400, 'Maximum of 3 custom presets reached', { instance: req.originalUrl });
      return;
    }

    const { label, name, lowColor, highColor, midpoint } = req.body as {
      label?: string;
      name?: string;
      lowColor?: string;
      highColor?: string;
      midpoint?: number;
    };
    const resolvedName = (label ?? name)?.trim();
    if (
      !resolvedName ||
      typeof lowColor !== 'string' ||
      !HEX_COLOR_RE.test(lowColor) ||
      typeof highColor !== 'string' ||
      !HEX_COLOR_RE.test(highColor)
    ) {
      sendProblem(res, 400, 'Preset name and valid #RRGGBB lowColor/highColor are required', {
        instance: req.originalUrl,
      });
      return;
    }

    const resolvedMidpoint =
      typeof midpoint === 'number' && Number.isFinite(midpoint)
        ? Math.max(0, Math.min(100, Math.round(midpoint)))
        : 50;

    res
      .status(201)
      .json(
        skillsRepository.createHeatmapPreset(
          userId,
          resolvedName,
          lowColor,
          highColor,
          resolvedMidpoint,
        ),
      );
  });

  router.delete('/heatmap-presets/:id', (req: AuthenticatedRequest, res) => {
    if (!skillsRepository.deleteHeatmapPreset(String(req.params['id']), requireUser(req).id)) {
      sendProblem(res, 404, 'Preset not found', { instance: req.originalUrl });
      return;
    }
    res.status(204).end();
  });

  return router;
}
