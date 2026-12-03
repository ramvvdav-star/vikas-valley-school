import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { db, hashPassword, verifyPassword } from './db.ts';

export type ErpRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface SessionUser {
  userId: number;
  username: string;
  fullName: string;
  role: ErpRole;
}

export interface AuthedRequest extends Request {
  user?: SessionUser;
}

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export function signErpToken(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      exp: Date.now() + 10 * 60 * 60 * 1000,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyErpToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as SessionUser & {
      exp?: number;
    };
    if (
      typeof parsed.userId !== 'number' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.fullName !== 'string' ||
      !['admin', 'teacher', 'student', 'parent'].includes(parsed.role) ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      username: parsed.username,
      fullName: parsed.fullName,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export function requireAuth(...allowedRoles: ErpRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const user = token ? verifyErpToken(token) : null;
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const dbRow = db
      .prepare('SELECT id, username, full_name, role, is_active FROM users WHERE id = ?')
      .get(user.userId) as
      | { id: number; username: string; full_name: string; role: ErpRole; is_active: number }
      | undefined;
    if (!dbRow || dbRow.is_active !== 1 || dbRow.role !== user.role) {
      res.status(401).json({ error: 'Account session is inactive or invalid.' });
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(dbRow.role)) {
      res.status(403).json({ error: 'Access denied for your role.' });
      return;
    }
    req.user = {
      userId: dbRow.id,
      username: dbRow.username,
      fullName: dbRow.full_name,
      role: dbRow.role,
    };
    next();
  };
}

export function getAdminSetupState(): 'env_configured' | 'claimed' | 'needs_setup' {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return 'env_configured';
  }
  const row = db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1").get();
  return row ? 'claimed' : 'needs_setup';
}

export function ensureEnvAdminUser(): SessionUser | null {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envPass) return null;
  const admin = db
    .prepare("SELECT id, username, full_name, role FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: number; username: string; full_name: string; role: 'admin' } | undefined;
  if (!admin) {
    const { salt, hash } = hashPassword(envPass);
    const info = db
      .prepare(
        "INSERT INTO users (username, full_name, role, email, password_salt, password_hash) VALUES ('admin', 'School Administrator', 'admin', 'office@vikasvalleypublicschool.edu.in', ?, ?)"
      )
      .run(salt, hash);
    return {
      userId: Number(info.lastInsertRowid),
      username: 'admin',
      fullName: 'School Administrator',
      role: 'admin',
    };
  }
  return {
    userId: admin.id,
    username: admin.username,
    fullName: admin.full_name,
    role: 'admin',
  };
}

export function authenticateUser(username: string, password: string): SessionUser | null {
  const trimmedUser = username.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && (trimmedUser === 'admin' || trimmedUser === 'administrator')) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    if (crypto.timingSafeEqual(a, b)) {
      return ensureEnvAdminUser();
    }
    return null;
  }
  const row = db
    .prepare(
      'SELECT id, username, full_name, role, password_salt, password_hash, is_active FROM users WHERE lower(username) = ?'
    )
    .get(trimmedUser) as
    | {
        id: number;
        username: string;
        full_name: string;
        role: ErpRole;
        password_salt: string;
        password_hash: string;
        is_active: number;
      }
    | undefined;
  if (!row || row.is_active !== 1) return null;
  if (!verifyPassword(password, row.password_salt, row.password_hash)) return null;
  return {
    userId: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
  };
}

export function assertParentOwnsStudent(parentUserId: number, studentUserId: number): boolean {
  const row = db
    .prepare('SELECT id FROM parent_student_links WHERE parent_user_id = ? AND student_user_id = ?')
    .get(parentUserId, studentUserId);
  return Boolean(row);
}

export function assertTeacherAssignedToClass(teacherUserId: number, classId: number): boolean {
  const assigned = db
    .prepare('SELECT id FROM teacher_assignments WHERE teacher_user_id = ? AND class_id = ?')
    .get(teacherUserId, classId);
  if (assigned) return true;
  const classTeacher = db
    .prepare('SELECT id FROM classes WHERE id = ? AND class_teacher_user_id = ?')
    .get(classId, teacherUserId);
  return Boolean(classTeacher);
}
