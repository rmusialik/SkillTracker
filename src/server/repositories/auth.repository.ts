import { User, UserRole } from '../../app/core/models/user.model';
import { db } from '../db';

export interface UserAuthRecord extends User {
  password_hash: string;
}

export const authRepository = {
  findUserByEmail(email: string): UserAuthRecord | undefined {
    return db
      .prepare(
        'SELECT id, name, email, password_hash, role, title FROM users WHERE LOWER(email) = LOWER(?)',
      )
      .get(email.trim()) as UserAuthRecord | undefined;
  },

  findAllUsers(): User[] {
    return db
      .prepare('SELECT id, name, email, role, title FROM users ORDER BY name')
      .all() as unknown as User[];
  },

  userExists(id: string): boolean {
    return Boolean(db.prepare('SELECT 1 FROM users WHERE id = ?').get(id));
  },

  pruneExpiredSessions(nowIso: string): void {
    db.prepare('DELETE FROM sessions WHERE expires_at IS NOT NULL AND expires_at <= ?').run(nowIso);
  },

  createSession(token: string, userId: string, createdAt: string, expiresAt: string): void {
    db.prepare(
      'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    ).run(token, userId, createdAt, expiresAt);
  },

  findActiveSessionUser(token: string, nowMs: number): User | null {
    const row = db
      .prepare(
        `SELECT s.expires_at AS expiresAt, u.id, u.name, u.email, u.role, u.title
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`,
      )
      .get(token) as (User & { expiresAt: string | null }) | undefined;

    if (!row) {
      return null;
    }

    if (!row.expiresAt || Date.parse(row.expiresAt) <= nowMs) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return null;
    }

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role as UserRole,
      title: row.title,
    };
  },

  deleteSession(token: string): void {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  },
};
