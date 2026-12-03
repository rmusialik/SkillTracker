import { randomUUID } from 'node:crypto';
import {
  Course,
  CourseChapter,
  CourseStatus,
  CourseTemplate,
  CreateCourseChapterInput,
} from '../../app/core/models/course.model';
import { db } from '../db';

interface CourseRow {
  id: string;
  user_id: string;
  title: string;
  category: string;
  skill_ids_json: string;
  chapters_json: string;
  status: CourseStatus;
  progress_percent: number;
  due_date: string;
  assigned_by: string | null;
}

interface CourseTemplateRow {
  id: string;
  title: string;
  category: string;
  skill_ids_json: string;
  chapters_json: string;
}

function loadCourseSkillMap(userId?: string): Map<string, string[]> {
  const rows = (
    userId
      ? db
          .prepare(
            `SELECT cs.course_id, cs.skill_id
             FROM course_skills cs
             INNER JOIN courses c ON c.id = cs.course_id
             WHERE c.user_id = ?`,
          )
          .all(userId)
      : db.prepare('SELECT course_id, skill_id FROM course_skills').all()
  ) as {
    course_id: string;
    skill_id: string;
  }[];
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const list = map.get(row.course_id);
    if (list) {
      list.push(row.skill_id);
    } else {
      map.set(row.course_id, [row.skill_id]);
    }
  }
  return map;
}

function loadTemplateSkillMap(): Map<string, string[]> {
  const rows = db.prepare('SELECT template_id, skill_id FROM course_template_skills').all() as {
    template_id: string;
    skill_id: string;
  }[];
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const list = map.get(row.template_id);
    if (list) {
      list.push(row.skill_id);
    } else {
      map.set(row.template_id, [row.skill_id]);
    }
  }
  return map;
}

function filterValidSkillIds(skillIds: string[]): string[] {
  if (skillIds.length === 0) {
    return [];
  }
  const valid = new Set(
    (db.prepare('SELECT id FROM skills').all() as { id: string }[]).map((r) => r.id),
  );
  return Array.from(new Set(skillIds.filter((id) => valid.has(id))));
}

function toCourse(row: CourseRow, skillIds: string[]): Course {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    category: row.category,
    skillIds,
    chapters: JSON.parse(row.chapters_json || '[]') as CourseChapter[],
    status: row.status,
    progressPercent: row.progress_percent,
    dueDate: row.due_date,
    ...(row.assigned_by ? { assignedBy: row.assigned_by } : {}),
  };
}

function toCourseTemplate(row: CourseTemplateRow, skillIds: string[]): CourseTemplate {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    skillIds,
    chapters: JSON.parse(row.chapters_json) as CreateCourseChapterInput[],
  };
}

export const coursesRepository = {
  findAllCourses(): Course[] {
    const rows = db
      .prepare('SELECT * FROM courses ORDER BY id DESC')
      .all() as unknown as CourseRow[];
    const skillMap = loadCourseSkillMap();
    return rows.map((row) => toCourse(row, skillMap.get(row.id) ?? []));
  },

  findCoursesByUserId(userId: string): Course[] {
    const rows = db
      .prepare('SELECT * FROM courses WHERE user_id = ? ORDER BY id DESC')
      .all(userId) as unknown as CourseRow[];
    const skillMap = loadCourseSkillMap(userId);
    return rows.map((row) => toCourse(row, skillMap.get(row.id) ?? []));
  },

  findCourseById(id: string): Course | null {
    const row = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as unknown as
      CourseRow | undefined;
    if (!row) {
      return null;
    }
    const skillIds = (
      db.prepare('SELECT skill_id FROM course_skills WHERE course_id = ?').all(id) as {
        skill_id: string;
      }[]
    ).map((r) => r.skill_id);
    return toCourse(row, skillIds);
  },

  createCourse(input: {
    userId: string;
    title: string;
    category: string;
    skillIds: string[];
    chapters: CourseChapter[];
    dueDate: string;
    assignedBy: string | null;
  }): Course {
    const id = `c-${randomUUID().slice(0, 8)}`;
    const validSkillIds = filterValidSkillIds(input.skillIds);

    db.exec('BEGIN');
    try {
      db.prepare(
        'INSERT INTO courses (id, user_id, title, category, skill_ids_json, chapters_json, status, progress_percent, due_date, assigned_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        id,
        input.userId,
        input.title,
        input.category,
        JSON.stringify(validSkillIds),
        JSON.stringify(input.chapters),
        'not-started',
        0,
        input.dueDate,
        input.assignedBy,
      );
      const insertSkill = db.prepare(
        'INSERT OR IGNORE INTO course_skills (course_id, skill_id) VALUES (?, ?)',
      );
      for (const skillId of validSkillIds) {
        insertSkill.run(id, skillId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      id,
      userId: input.userId,
      title: input.title,
      category: input.category,
      skillIds: validSkillIds,
      chapters: input.chapters,
      status: 'not-started',
      progressPercent: 0,
      dueDate: input.dueDate,
      ...(input.assignedBy ? { assignedBy: input.assignedBy } : {}),
    };
  },

  updateCourseProgress(
    id: string,
    chapters: CourseChapter[],
    progressPercent: number,
    status: CourseStatus,
  ): Course | null {
    db.prepare(
      'UPDATE courses SET chapters_json = ?, progress_percent = ?, status = ? WHERE id = ?',
    ).run(JSON.stringify(chapters), progressPercent, status, id);
    return this.findCourseById(id);
  },

  findAllTemplates(): CourseTemplate[] {
    const rows = db
      .prepare(
        'SELECT id, title, category, skill_ids_json, chapters_json FROM course_templates ORDER BY title',
      )
      .all() as unknown as CourseTemplateRow[];
    const skillMap = loadTemplateSkillMap();
    return rows.map((row) => toCourseTemplate(row, skillMap.get(row.id) ?? []));
  },

  createTemplate(input: Omit<CourseTemplate, 'id'>): CourseTemplate {
    const validSkillIds = filterValidSkillIds(input.skillIds);
    const created: CourseTemplate = {
      id: `ct-${randomUUID().slice(0, 8)}`,
      ...input,
      skillIds: validSkillIds,
    };

    db.exec('BEGIN');
    try {
      db.prepare(
        'INSERT INTO course_templates (id, title, category, skill_ids_json, chapters_json) VALUES (?, ?, ?, ?, ?)',
      ).run(
        created.id,
        created.title,
        created.category,
        JSON.stringify(validSkillIds),
        JSON.stringify(created.chapters),
      );
      const insertSkill = db.prepare(
        'INSERT OR IGNORE INTO course_template_skills (template_id, skill_id) VALUES (?, ?)',
      );
      for (const skillId of validSkillIds) {
        insertSkill.run(created.id, skillId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return created;
  },

  updateTemplate(id: string, input: Omit<CourseTemplate, 'id'>): CourseTemplate | null {
    const validSkillIds = filterValidSkillIds(input.skillIds);

    db.exec('BEGIN');
    try {
      const result = db
        .prepare(
          'UPDATE course_templates SET title = ?, category = ?, skill_ids_json = ?, chapters_json = ? WHERE id = ?',
        )
        .run(
          input.title,
          input.category,
          JSON.stringify(validSkillIds),
          JSON.stringify(input.chapters),
          id,
        );
      if (result.changes === 0) {
        db.exec('ROLLBACK');
        return null;
      }

      db.prepare('DELETE FROM course_template_skills WHERE template_id = ?').run(id);
      const insertSkill = db.prepare(
        'INSERT OR IGNORE INTO course_template_skills (template_id, skill_id) VALUES (?, ?)',
      );
      for (const skillId of validSkillIds) {
        insertSkill.run(id, skillId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { id, ...input, skillIds: validSkillIds };
  },

  deleteTemplate(id: string): boolean {
    const result = db.prepare('DELETE FROM course_templates WHERE id = ?').run(id);
    return result.changes > 0;
  },
};
