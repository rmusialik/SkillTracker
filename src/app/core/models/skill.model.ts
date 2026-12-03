export type SkillLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SkillTier = 'none' | 'beginner' | 'intermediate' | 'advanced' | 'expert';

export const SKILL_LEVELS: readonly SkillLevel[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function getSkillTier(level: SkillLevel): { tier: SkillTier; label: string } {
  if (level === 0) {
    return { tier: 'none', label: 'None' };
  }
  if (level <= 3) {
    return { tier: 'beginner', label: 'Beginner' };
  }
  if (level <= 6) {
    return { tier: 'intermediate', label: 'Intermediate' };
  }
  if (level <= 8) {
    return { tier: 'advanced', label: 'Advanced' };
  }
  return { tier: 'expert', label: 'Expert' };
}

export interface SkillDefinition {
  id: string;
  name: string;
  categories: string[];
}

export interface MemberSkill {
  userId: string;
  skillId: string;
  level: SkillLevel;
}

export interface UpdateSkillRequest {
  userId: string;
  skillId: string;
  level: SkillLevel;
}

export interface SkillRequirement {
  skillId: string;
  targetLevel: SkillLevel;
}

export interface RoleSkillPreset {
  id: string;
  name: string;
  requirements: SkillRequirement[];
}

export interface CreateRolePresetRequest {
  name: string;
  requirements: SkillRequirement[];
}
