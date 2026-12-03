import { SkillLevel, SkillRequirement } from '../../core/models/skill.model';

/**
 * Computes a 0..100 percentage indicating how well a member's skill levels
 * match a role preset's target requirements.
 */
export function calculateRoleFitScore(
  requirements: SkillRequirement[],
  getLevel: (skillId: string) => SkillLevel,
): number {
  const active = requirements.filter((r) => r.targetLevel > 0);
  if (active.length === 0) {
    return 100;
  }

  const totalRatio = active.reduce((sum, req) => {
    const actual = getLevel(req.skillId);
    return sum + Math.min(actual, req.targetLevel) / req.targetLevel;
  }, 0);

  return Math.round((totalRatio / active.length) * 100);
}
