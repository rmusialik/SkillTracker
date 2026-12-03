import { randomUUID } from 'node:crypto';
import {
  MemberSkill,
  RoleSkillPreset,
  SkillDefinition,
  SkillLevel,
  SkillRequirement,
} from '../../app/core/models/skill.model';
import { GradientPreset } from '../../app/shared/utils/color-gradient';
import { db } from '../db';

export const skillsRepository = {
  findAllDefinitions(): SkillDefinition[] {
    const rows = db.prepare('SELECT id, name, categories_json FROM skills').all() as unknown as {
      id: string;
      name: string;
      categories_json: string;
    }[];
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      categories: JSON.parse(row.categories_json) as string[],
    }));
  },

  findAllMemberSkills(): MemberSkill[] {
    return db
      .prepare('SELECT user_id AS userId, skill_id AS skillId, level FROM member_skills')
      .all() as unknown as MemberSkill[];
  },

  findMemberSkillsByUserId(userId: string): MemberSkill[] {
    return db
      .prepare(
        'SELECT user_id AS userId, skill_id AS skillId, level FROM member_skills WHERE user_id = ?',
      )
      .all(userId) as unknown as MemberSkill[];
  },

  upsertMemberSkill(userId: string, skillId: string, level: SkillLevel): MemberSkill {
    db.prepare(
      `INSERT INTO member_skills (user_id, skill_id, level)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, skill_id) DO UPDATE SET level = excluded.level`,
    ).run(userId, skillId, level);
    return { userId, skillId, level };
  },

  createSkill(name: string, categories: string[]): SkillDefinition {
    const created: SkillDefinition = {
      id: `sk-${randomUUID().slice(0, 8)}`,
      name,
      categories,
    };
    db.prepare('INSERT INTO skills (id, name, categories_json) VALUES (?, ?, ?)').run(
      created.id,
      created.name,
      JSON.stringify(created.categories),
    );
    return created;
  },

  updateSkill(id: string, name: string, categories: string[]): SkillDefinition | null {
    const result = db
      .prepare('UPDATE skills SET name = ?, categories_json = ? WHERE id = ?')
      .run(name, JSON.stringify(categories), id);
    return result.changes === 0 ? null : { id, name, categories };
  },

  deleteSkill(id: string): boolean {
    const result = db.prepare('DELETE FROM skills WHERE id = ?').run(id);
    return result.changes > 0;
  },

  findAllTags(): string[] {
    const rows = db.prepare('SELECT name FROM tags ORDER BY name').all() as unknown as {
      name: string;
    }[];
    return rows.map((r) => r.name);
  },

  createTagAndAttach(name: string, skillIds: string[]): void {
    db.exec('BEGIN');
    try {
      db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(name);
      if (skillIds.length > 0) {
        const getSkill = db.prepare('SELECT id, categories_json FROM skills WHERE id = ?');
        const updateSkill = db.prepare('UPDATE skills SET categories_json = ? WHERE id = ?');
        for (const skillId of skillIds) {
          const row = getSkill.get(skillId) as { id: string; categories_json: string } | undefined;
          if (row) {
            const cats = JSON.parse(row.categories_json) as string[];
            if (!cats.includes(name)) {
              updateSkill.run(JSON.stringify([...cats, name]), skillId);
            }
          }
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  deleteTagCascade(tagName: string): void {
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM tags WHERE name = ?').run(tagName);
      const allSkills = db.prepare('SELECT id, categories_json FROM skills').all() as unknown as {
        id: string;
        categories_json: string;
      }[];
      const updateSkill = db.prepare('UPDATE skills SET categories_json = ? WHERE id = ?');
      for (const row of allSkills) {
        const cats = JSON.parse(row.categories_json) as string[];
        if (cats.includes(tagName)) {
          updateSkill.run(JSON.stringify(cats.filter((c) => c !== tagName)), row.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  findAllRolePresets(): RoleSkillPreset[] {
    const presets = db.prepare('SELECT id, name FROM role_presets').all() as unknown as {
      id: string;
      name: string;
    }[];
    const reqRows = db
      .prepare('SELECT preset_id, skill_id, target_level FROM role_preset_requirements')
      .all() as unknown as { preset_id: string; skill_id: string; target_level: SkillLevel }[];

    const reqMap = new Map<string, SkillRequirement[]>();
    for (const row of reqRows) {
      const list = reqMap.get(row.preset_id);
      const item: SkillRequirement = { skillId: row.skill_id, targetLevel: row.target_level };
      if (list) {
        list.push(item);
      } else {
        reqMap.set(row.preset_id, [item]);
      }
    }

    return presets.map((preset) => ({
      id: preset.id,
      name: preset.name,
      requirements: reqMap.get(preset.id) ?? [],
    }));
  },

  createRolePreset(name: string, requirements: SkillRequirement[]): RoleSkillPreset | null {
    const validSkillIds = new Set(
      (db.prepare('SELECT id FROM skills').all() as { id: string }[]).map((r) => r.id),
    );
    const deduped = new Map<string, SkillRequirement>();
    for (const req of requirements) {
      if (validSkillIds.has(req.skillId)) {
        deduped.set(req.skillId, req);
      }
    }
    const validReqs = Array.from(deduped.values());
    if (validReqs.length === 0) {
      return null;
    }

    const created: RoleSkillPreset = {
      id: `rp-${randomUUID().slice(0, 8)}`,
      name,
      requirements: validReqs,
    };

    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO role_presets (id, name, requirements_json) VALUES (?, ?, ?)').run(
        created.id,
        created.name,
        JSON.stringify(validReqs),
      );
      const insertReq = db.prepare(
        'INSERT OR IGNORE INTO role_preset_requirements (preset_id, skill_id, target_level) VALUES (?, ?, ?)',
      );
      for (const req of validReqs) {
        insertReq.run(created.id, req.skillId, req.targetLevel);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return created;
  },

  findHeatmapPresetsByUserId(userId: string): GradientPreset[] {
    return db
      .prepare(
        'SELECT id, name AS label, low_color AS lowColor, high_color AS highColor, midpoint FROM user_heatmap_presets WHERE user_id = ?',
      )
      .all(userId) as unknown as GradientPreset[];
  },

  countHeatmapPresetsByUserId(userId: string): number {
    const row = db
      .prepare('SELECT COUNT(*) AS count FROM user_heatmap_presets WHERE user_id = ?')
      .get(userId) as { count: number };
    return row.count;
  },

  createHeatmapPreset(
    userId: string,
    label: string,
    lowColor: string,
    highColor: string,
    midpoint: number,
  ): GradientPreset {
    const id = `hp-${randomUUID().slice(0, 8)}`;
    db.prepare(
      'INSERT INTO user_heatmap_presets (id, user_id, name, low_color, high_color, midpoint) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, userId, label, lowColor, highColor, midpoint);
    return { id, label, lowColor, highColor, midpoint };
  },

  deleteHeatmapPreset(id: string, userId: string): boolean {
    const result = db
      .prepare('DELETE FROM user_heatmap_presets WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return result.changes > 0;
  },
};
