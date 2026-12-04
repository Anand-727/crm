import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export class AuthService {
  constructor(private readonly db: DatabaseSync) {}

  ensureDefaultUser(): boolean {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM users').get() as {
      count: number;
    };
    if (row.count > 0) return false;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run('Alex Morgan', 'alex@personalcrm.local', hashPassword('crm12345'), now);
    return true;
  }

  register(name: string, email: string, password: string): { token: string; user: AuthUser } {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) throw new Error('Name is required');
    if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Valid email is required');
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }

    const existing = this.db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(cleanEmail) as { id: number } | undefined;
    if (existing) {
      throw new Error('An account with this email already exists');
    }

    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(cleanName, cleanEmail, hashPassword(password), now);

    const user: AuthUser = {
      id: Number(res.lastInsertRowid),
      name: cleanName,
      email: cleanEmail,
    };
    const token = this.createSession(user.id);
    return { token, user };
  }

  login(email: string, password: string): { token: string; user: AuthUser } {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required');
    }

    const row = this.db
      .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
      .get(cleanEmail) as UserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      throw new Error('Invalid email or password');
    }

    const token = this.createSession(row.id);
    return {
      token,
      user: { id: row.id, name: row.name, email: row.email },
    };
  }

  createSession(userId: number): string {
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    this.db
      .prepare(
        `INSERT INTO sessions (token, user_id, created_at, expires_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(token, userId, now.toISOString(), expires.toISOString());
    return token;
  }

  getSessionUser(token: string | undefined): AuthUser | null {
    if (!token) return null;
    const row = this.db
      .prepare(
        `SELECT u.id, u.name, u.email, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token) as (AuthUser & { expires_at: string }) | undefined;

    if (!row) return null;
    if (row.expires_at < new Date().toISOString()) {
      this.logout(token);
      return null;
    }
    return { id: row.id, name: row.name, email: row.email };
  }

  logout(token: string | undefined) {
    if (!token) return;
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}
