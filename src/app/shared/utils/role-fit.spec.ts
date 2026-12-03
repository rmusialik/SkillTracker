import { SkillLevel } from '../../core/models/skill.model';
import { calculateRoleFitScore } from './role-fit';

describe('calculateRoleFitScore', () => {
  it('returns 100 when all requirements are met or exceeded', () => {
    const levels: Record<string, SkillLevel> = { 's-angular': 9, 's-ts': 8 };
    const score = calculateRoleFitScore(
      [
        { skillId: 's-angular', targetLevel: 7 },
        { skillId: 's-ts', targetLevel: 8 },
      ],
      (id) => levels[id] ?? 0,
    );
    expect(score).toBe(100);
  });

  it('computes partial fit percentage accurately', () => {
    const levels: Record<string, SkillLevel> = { 's-angular': 4, 's-ts': 4 };
    const score = calculateRoleFitScore(
      [
        { skillId: 's-angular', targetLevel: 8 },
        { skillId: 's-ts', targetLevel: 8 },
      ],
      (id) => levels[id] ?? 0,
    );
    expect(score).toBe(50);
  });
});
