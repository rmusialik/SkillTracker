import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import {
  MOCK_COURSE_TEMPLATES,
  MOCK_COURSES,
  MOCK_MEMBER_SKILLS,
  MOCK_ROLE_PRESETS,
  MOCK_SKILL_DEFINITIONS,
  MOCK_USERS,
} from '../app/core/mock/mock-data';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };

const defaultDbPath = process.env['WEBSITE_SITE_NAME']
  ? join(process.env['HOME'] || '/home', 'data', 'skilltrack.db')
  : join(process.cwd(), 'data', 'skilltrack.db');
const dbPath = process.env['DB_PATH'] || defaultDbPath;
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) {
    return false;
  }
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('member', 'manager')),
      title TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      skill_ids_json TEXT NOT NULL DEFAULT '[]',
      chapters_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL CHECK (status IN ('not-started', 'in-progress', 'completed')),
      progress_percent INTEGER NOT NULL CHECK (progress_percent BETWEEN 0 AND 100),
      due_date TEXT NOT NULL,
      assigned_by TEXT
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      categories_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS member_skills (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      level INTEGER NOT NULL CHECK (level BETWEEN 0 AND 10),
      PRIMARY KEY (user_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS role_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      requirements_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_heatmap_presets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      low_color TEXT NOT NULL,
      high_color TEXT NOT NULL,
      midpoint INTEGER NOT NULL DEFAULT 50
    );

    CREATE TABLE IF NOT EXISTS course_templates (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      skill_ids_json TEXT NOT NULL DEFAULT '[]',
      chapters_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS tags (
      name TEXT PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS course_skills (
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      PRIMARY KEY (course_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS course_template_skills (
      template_id TEXT NOT NULL REFERENCES course_templates(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      PRIMARY KEY (template_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS role_preset_requirements (
      preset_id TEXT NOT NULL REFERENCES role_presets(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      target_level INTEGER NOT NULL CHECK (target_level BETWEEN 1 AND 10),
      PRIMARY KEY (preset_id, skill_id)
    );
  `);

  // Migrate existing SQLite DBs created before skill_ids_json / chapters_json existed
  const cols = db.prepare('PRAGMA table_info(courses)').all() as unknown as { name: string }[];
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('skill_ids_json')) {
    db.exec(`ALTER TABLE courses ADD COLUMN skill_ids_json TEXT NOT NULL DEFAULT '[]';`);
  }

  const presetCols = db.prepare('PRAGMA table_info(user_heatmap_presets)').all() as unknown as {
    name: string;
  }[];
  if (!presetCols.some((c) => c.name === 'midpoint')) {
    db.exec(`ALTER TABLE user_heatmap_presets ADD COLUMN midpoint INTEGER NOT NULL DEFAULT 50;`);
  }

  const sessionCols = db.prepare('PRAGMA table_info(sessions)').all() as unknown as {
    name: string;
  }[];
  if (!sessionCols.some((c) => c.name === 'expires_at')) {
    db.exec(`ALTER TABLE sessions ADD COLUMN expires_at TEXT;`);
    db.prepare('UPDATE sessions SET expires_at = ? WHERE expires_at IS NULL').run(
      new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    );
  }
  if (!colNames.has('chapters_json')) {
    db.exec(`ALTER TABLE courses ADD COLUMN chapters_json TEXT NOT NULL DEFAULT '[]';`);
    const updateSeeded = db.prepare(
      'UPDATE courses SET skill_ids_json = ?, chapters_json = ?, status = ?, progress_percent = ? WHERE id = ?',
    );
    for (const c of MOCK_COURSES) {
      updateSeeded.run(
        JSON.stringify(c.skillIds),
        JSON.stringify(c.chapters),
        c.status,
        c.progressPercent,
        c.id,
      );
    }
  }

  backfillSkillJoinTables();
}

function backfillSkillJoinTables(): void {
  const alreadyBackfilled = db
    .prepare('SELECT value FROM schema_meta WHERE key = ?')
    .get('skill_join_backfilled_v1') as { value: string } | undefined;
  if (alreadyBackfilled) {
    return;
  }

  const validSkills = new Set(
    (db.prepare('SELECT id FROM skills').all() as { id: string }[]).map((r) => r.id),
  );
  if (validSkills.size === 0) {
    return;
  }

  const courseSkillCount = (
    db.prepare('SELECT COUNT(*) AS count FROM course_skills').get() as { count: number }
  ).count;
  if (courseSkillCount === 0) {
    const courses = db.prepare('SELECT id, skill_ids_json FROM courses').all() as {
      id: string;
      skill_ids_json: string;
    }[];
    const insertCourseSkill = db.prepare(
      'INSERT OR IGNORE INTO course_skills (course_id, skill_id) VALUES (?, ?)',
    );
    for (const c of courses) {
      for (const skillId of JSON.parse(c.skill_ids_json || '[]') as string[]) {
        if (validSkills.has(skillId)) {
          insertCourseSkill.run(c.id, skillId);
        }
      }
    }
  }

  const templateSkillCount = (
    db.prepare('SELECT COUNT(*) AS count FROM course_template_skills').get() as { count: number }
  ).count;
  if (templateSkillCount === 0) {
    const templates = db.prepare('SELECT id, skill_ids_json FROM course_templates').all() as {
      id: string;
      skill_ids_json: string;
    }[];
    const insertTemplateSkill = db.prepare(
      'INSERT OR IGNORE INTO course_template_skills (template_id, skill_id) VALUES (?, ?)',
    );
    for (const t of templates) {
      for (const skillId of JSON.parse(t.skill_ids_json || '[]') as string[]) {
        if (validSkills.has(skillId)) {
          insertTemplateSkill.run(t.id, skillId);
        }
      }
    }
  }

  const presetReqCount = (
    db.prepare('SELECT COUNT(*) AS count FROM role_preset_requirements').get() as { count: number }
  ).count;
  if (presetReqCount === 0) {
    const presets = db.prepare('SELECT id, requirements_json FROM role_presets').all() as {
      id: string;
      requirements_json: string;
    }[];
    const insertPresetReq = db.prepare(
      'INSERT OR IGNORE INTO role_preset_requirements (preset_id, skill_id, target_level) VALUES (?, ?, ?)',
    );
    for (const p of presets) {
      for (const req of JSON.parse(p.requirements_json || '[]') as {
        skillId: string;
        targetLevel: number;
      }[]) {
        if (validSkills.has(req.skillId)) {
          insertPresetReq.run(p.id, req.skillId, req.targetLevel);
        }
      }
    }
  }

  db.prepare('INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)').run(
    'skill_join_backfilled_v1',
    '1',
  );
}

function insertCourseTemplatesOnce(): void {
  const seeded = db
    .prepare('SELECT value FROM schema_meta WHERE key = ?')
    .get('templates_seeded_v1') as { value: string } | undefined;
  if (seeded) {
    return;
  }

  const insertTemplate = db.prepare(
    'INSERT OR IGNORE INTO course_templates (id, title, category, skill_ids_json, chapters_json) VALUES (?, ?, ?, ?, ?)',
  );
  const insertTemplateSkill = db.prepare(
    'INSERT OR IGNORE INTO course_template_skills (template_id, skill_id) VALUES (?, ?)',
  );
  for (const ct of MOCK_COURSE_TEMPLATES) {
    insertTemplate.run(
      ct.id,
      ct.title,
      ct.category,
      JSON.stringify(ct.skillIds),
      JSON.stringify(ct.chapters),
    );
    for (const skillId of ct.skillIds) {
      insertTemplateSkill.run(ct.id, skillId);
    }
  }

  db.prepare('INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)').run(
    'templates_seeded_v1',
    '1',
  );
}

function syncSeedUsersAndSkills(): void {
  const existingUserIds = new Set(
    (db.prepare('SELECT id FROM users').all() as { id: string }[]).map((r) => r.id),
  );
  const insertUser = db.prepare(
    'INSERT OR IGNORE INTO users (id, name, email, password_hash, role, title) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertMemberSkill = db.prepare(
    'INSERT OR IGNORE INTO member_skills (user_id, skill_id, level) VALUES (?, ?, ?)',
  );
  const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');

  withTransaction(() => {
    for (const u of MOCK_USERS) {
      if (!existingUserIds.has(u.id)) {
        insertUser.run(u.id, u.name, u.email, hashPassword(u.password), u.role, u.title);
      }
    }
    const memberSkillsSeeded = db
      .prepare('SELECT value FROM schema_meta WHERE key = ?')
      .get('member_skills_seeded_v1') as { value: string } | undefined;
    if (!memberSkillsSeeded) {
      for (const ms of MOCK_MEMBER_SKILLS) {
        insertMemberSkill.run(ms.userId, ms.skillId, ms.level);
      }
      db.prepare('INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)').run(
        'member_skills_seeded_v1',
        '1',
      );
    }
    insertCourseTemplatesOnce();
    const existingTagCount = (
      db.prepare('SELECT COUNT(*) AS count FROM tags').get() as { count: number }
    ).count;
    if (existingTagCount === 0) {
      for (const s of MOCK_SKILL_DEFINITIONS) {
        for (const cat of s.categories) {
          insertTag.run(cat);
        }
      }
      insertTag.run('Security');
    }
  });
}

function seedIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count > 0) {
    syncSeedUsersAndSkills();
    return;
  }

  withTransaction(() => {
    const insertUser = db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, title) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const u of MOCK_USERS) {
      insertUser.run(u.id, u.name, u.email, hashPassword(u.password), u.role, u.title);
    }

    const insertSkill = db.prepare(
      'INSERT INTO skills (id, name, categories_json) VALUES (?, ?, ?)',
    );
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
    for (const s of MOCK_SKILL_DEFINITIONS) {
      insertSkill.run(s.id, s.name, JSON.stringify(s.categories));
      for (const cat of s.categories) {
        insertTag.run(cat);
      }
    }
    insertTag.run('Security');

    const insertCourse = db.prepare(
      'INSERT INTO courses (id, user_id, title, category, skill_ids_json, chapters_json, status, progress_percent, due_date, assigned_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const insertCourseSkill = db.prepare(
      'INSERT OR IGNORE INTO course_skills (course_id, skill_id) VALUES (?, ?)',
    );
    for (const c of MOCK_COURSES) {
      insertCourse.run(
        c.id,
        c.userId,
        c.title,
        c.category,
        '[]',
        JSON.stringify(c.chapters),
        c.status,
        c.progressPercent,
        c.dueDate,
        c.assignedBy ?? null,
      );
      for (const skillId of c.skillIds) {
        insertCourseSkill.run(c.id, skillId);
      }
    }

    const insertMemberSkill = db.prepare(
      'INSERT INTO member_skills (user_id, skill_id, level) VALUES (?, ?, ?)',
    );
    for (const ms of MOCK_MEMBER_SKILLS) {
      insertMemberSkill.run(ms.userId, ms.skillId, ms.level);
    }
    db.prepare('INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)').run(
      'member_skills_seeded_v1',
      '1',
    );

    const insertPreset = db.prepare(
      'INSERT INTO role_presets (id, name, requirements_json) VALUES (?, ?, ?)',
    );
    const insertPresetReq = db.prepare(
      'INSERT OR IGNORE INTO role_preset_requirements (preset_id, skill_id, target_level) VALUES (?, ?, ?)',
    );
    for (const p of MOCK_ROLE_PRESETS) {
      insertPreset.run(p.id, p.name, '[]');
      for (const req of p.requirements) {
        insertPresetReq.run(p.id, req.skillId, req.targetLevel);
      }
    }

    insertCourseTemplatesOnce();
  });
}

initSchema();
seedIfEmpty();
