import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_SERVERLESS_FS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL_ENV);
const LOCAL_DATA_DIR = path.resolve(__dirname, '..', '..', 'server', 'data');
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '..', '..', 'server', 'uploads');

function resolveWritableDir(preferred: string, tmpFallback: string): string {
  if (IS_SERVERLESS_FS) {
    fs.mkdirSync(tmpFallback, { recursive: true });
    return tmpFallback;
  }
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    fs.mkdirSync(tmpFallback, { recursive: true });
    return tmpFallback;
  }
}

export const DATA_DIR = resolveWritableDir(LOCAL_DATA_DIR, '/tmp/vvps_data');
export const UPLOAD_DIR = resolveWritableDir(LOCAL_UPLOAD_DIR, '/tmp/vvps_uploads');
const DB_FILE = path.join(DATA_DIR, 'vvps_school_erp.sqlite');

export const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON;');
try {
  db.exec('PRAGMA journal_mode = WAL;');
} catch {
  // Ephemeral/serverless filesystems may not support WAL; default journal mode works safely
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      is_current INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','teacher','student','parent')),
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      must_reset_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      section TEXT NOT NULL,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      class_teacher_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(name, section, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS teacher_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      employee_code TEXT NOT NULL UNIQUE,
      designation TEXT NOT NULL DEFAULT 'Teacher',
      qualification TEXT NOT NULL DEFAULT '',
      photo_url TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      UNIQUE(teacher_user_id, class_id, subject_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS teacher_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 1 AND 6),
      period_no INTEGER NOT NULL CHECK(period_no BETWEEN 1 AND 10),
      is_available INTEGER NOT NULL DEFAULT 1,
      UNIQUE(teacher_user_id, day_of_week, period_no)
    );

    CREATE TABLE IF NOT EXISTS class_subject_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      periods_per_week INTEGER NOT NULL DEFAULT 4 CHECK(periods_per_week BETWEEN 1 AND 12),
      preferred_teacher_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(class_id, subject_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS timetable_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL UNIQUE REFERENCES academic_years(id) ON DELETE CASCADE,
      periods_per_day INTEGER NOT NULL DEFAULT 8 CHECK(periods_per_day BETWEEN 4 AND 10),
      working_days INTEGER NOT NULL DEFAULT 6 CHECK(working_days BETWEEN 5 AND 6),
      school_start_time TEXT NOT NULL DEFAULT '08:00',
      period_duration_min INTEGER NOT NULL DEFAULT 40,
      breaks_json TEXT NOT NULL DEFAULT '[{"afterPeriod":4,"label":"Lunch Break","durationMin":30}]'
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      admission_no TEXT NOT NULL UNIQUE,
      roll_no TEXT NOT NULL,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
      dob TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      guardian_name TEXT DEFAULT '',
      guardian_phone TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_students_class ON student_profiles(class_id);

    CREATE TABLE IF NOT EXISTS parent_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL DEFAULT 'Parent',
      occupation TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS parent_student_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL DEFAULT 'Parent',
      is_primary INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(parent_user_id, student_user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_psl_parent ON parent_student_links(parent_user_id);
    CREATE INDEX IF NOT EXISTS idx_psl_student ON parent_student_links(student_user_id);

    CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      visibility TEXT NOT NULL CHECK(visibility IN ('school','class','private')),
      target_class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
      target_student_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('present','absent','late','half_day','approved_leave')),
      remarks TEXT DEFAULT '',
      marked_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_user_id, date)
    );
    CREATE INDEX IF NOT EXISTS idx_att_student_date ON attendance_records(student_user_id, date);

    CREATE TABLE IF NOT EXISTS timetable_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 1 AND 6),
      period_no INTEGER NOT NULL CHECK(period_no BETWEEN 1 AND 10),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      room TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(class_id, academic_year_id, day_of_week, period_no)
    );

    CREATE TABLE IF NOT EXISTS homework (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      instructions TEXT NOT NULL,
      due_date TEXT NOT NULL,
      allow_submission INTEGER NOT NULL DEFAULT 1,
      attachment_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_hw_class ON homework(class_id);

    CREATE TABLE IF NOT EXISTS student_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      homework_id INTEGER NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      answer_text TEXT DEFAULT '',
      attachment_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','submitted','late','reviewed','resubmission_required')),
      teacher_feedback TEXT DEFAULT '',
      reviewed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      submitted_at TEXT,
      reviewed_at TEXT,
      UNIQUE(homework_id, student_user_id)
    );

    CREATE TABLE IF NOT EXISTS study_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      uploaded_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      chapter TEXT NOT NULL DEFAULT '',
      resource_type TEXT NOT NULL CHECK(resource_type IN ('Notes','Worksheet','Practice Questions','Reference Document','Revision Resource')),
      description TEXT DEFAULT '',
      file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS study_material_access (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER NOT NULL REFERENCES study_materials(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      accessed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      results_published INTEGER NOT NULL DEFAULT 0,
      created_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exam_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      exam_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      max_marks INTEGER NOT NULL DEFAULT 100,
      room TEXT DEFAULT '',
      UNIQUE(exam_id, class_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS exam_marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      marks_obtained REAL NOT NULL,
      max_marks REAL NOT NULL DEFAULT 100,
      grade TEXT NOT NULL,
      teacher_remark TEXT DEFAULT '',
      entered_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(exam_id, student_user_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS student_remarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'Academic',
      remark TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      attachment_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      reviewed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS staff_leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      leave_type TEXT NOT NULL DEFAULT 'Casual Leave',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      reviewed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lesson_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      unit_title TEXT NOT NULL,
      objectives TEXT NOT NULL,
      planned_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','in_progress','completed')),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ptm_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      meeting_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT DEFAULT 'Campus Classroom',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS parent_teacher_meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_id INTEGER NOT NULL REFERENCES ptm_slots(id) ON DELETE CASCADE,
      parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_note TEXT DEFAULT '',
      teacher_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','completed','cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(slot_id, parent_user_id, student_user_id)
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      audience TEXT NOT NULL CHECK(audience IN ('all','teachers','students','parents','class')),
      target_class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      attachment_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      created_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      end_date TEXT DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('Holiday','Examination','School Event','PTM','Academic')),
      description TEXT DEFAULT '',
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      created_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_path TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS notification_preferences (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      in_app_enabled INTEGER NOT NULL DEFAULT 1,
      email_enabled INTEGER NOT NULL DEFAULT 0,
      sms_enabled INTEGER NOT NULL DEFAULT 0,
      whatsapp_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_delivery_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK(channel IN ('in_app','email','sms','whatsapp')),
      status TEXT NOT NULL,
      detail TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS portal_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      username_attempted TEXT NOT NULL,
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved')),
      resolved_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fee_structures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      tuition_annual REAL NOT NULL DEFAULT 0,
      activity_fee REAL NOT NULL DEFAULT 0,
      exam_fee REAL NOT NULL DEFAULT 0,
      admission_fee REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      UNIQUE(class_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS fee_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      annual_fee_amount REAL NOT NULL,
      due_date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      updated_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      UNIQUE(student_user_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS fee_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fee_account_id INTEGER NOT NULL REFERENCES fee_accounts(id) ON DELETE CASCADE,
      amount_paid REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      receipt_no TEXT NOT NULL UNIQUE,
      paid_on TEXT NOT NULL,
      recorded_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS admission_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      parent_name TEXT NOT NULL,
      student_name TEXT NOT NULL,
      applying_class TEXT NOT NULL,
      dob TEXT DEFAULT '',
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      previous_school TEXT DEFAULT '',
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','contacted','interaction_scheduled','admitted','archived')),
      office_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      opening_title TEXT NOT NULL,
      applicant_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      qualification TEXT NOT NULL,
      experience_years TEXT DEFAULT '',
      cover_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','shortlisted','interview_scheduled','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transport_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_code TEXT NOT NULL UNIQUE,
      route_name TEXT NOT NULL,
      vehicle_no TEXT NOT NULL,
      driver_name TEXT NOT NULL,
      driver_phone TEXT NOT NULL,
      attendant_name TEXT DEFAULT '',
      stops_summary TEXT NOT NULL,
      departure_time TEXT NOT NULL DEFAULT '07:10',
      monthly_fee REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS transport_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      route_id INTEGER NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
      pickup_stop TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused'))
    );

    CREATE TABLE IF NOT EXISTS library_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      isbn TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Reference',
      shelf_code TEXT NOT NULL DEFAULT 'A-01',
      total_copies INTEGER NOT NULL DEFAULT 1,
      available_copies INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS library_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
      borrower_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issued_on TEXT NOT NULL,
      due_date TEXT NOT NULL,
      returned_on TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'issued' CHECK(status IN ('issued','returned')),
      issued_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role TEXT NOT NULL CHECK(role IN ('admin','teacher','student','parent')),
      permission_key TEXT NOT NULL,
      is_allowed INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY(role, permission_key)
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);

  // Seed structural catalog (Academic Years, Classes, Subjects, Default Permissions, Settings)
  const yearCount = (db.prepare('SELECT COUNT(*) as c FROM academic_years').get() as { c: number }).c;
  if (yearCount === 0) {
    db.prepare("INSERT INTO academic_years (name, is_current) VALUES ('2025-26', 0), ('2026-27', 1)").run();
  }
  const currentYear = db.prepare('SELECT id FROM academic_years WHERE is_current = 1 LIMIT 1').get() as { id: number };

  const classCount = (db.prepare('SELECT COUNT(*) as c FROM classes').get() as { c: number }).c;
  if (classCount === 0 && currentYear) {
    const insertClass = db.prepare('INSERT OR IGNORE INTO classes (name, section, academic_year_id) VALUES (?, ?, ?)');
    const standardClasses: [string, string][] = [
      ['Nursery', 'Valley'],
      ['KG', 'Meadow'],
      ['Class I', 'A'],
      ['Class II', 'A'],
      ['Class III', 'A'],
      ['Class IV', 'A'],
      ['Class V', 'A'],
      ['Class VI', 'A'],
      ['Class VII', 'A'],
      ['Class VIII', 'A'],
      ['Class IX', 'A'],
      ['Class X', 'A'],
      ['Class XI', 'Science'],
      ['Class XII', 'Science'],
    ];
    for (const [name, section] of standardClasses) {
      insertClass.run(name, section, currentYear.id);
    }
  }

  const subjectCount = (db.prepare('SELECT COUNT(*) as c FROM subjects').get() as { c: number }).c;
  if (subjectCount === 0) {
    const insertSubj = db.prepare('INSERT OR IGNORE INTO subjects (name, code) VALUES (?, ?)');
    const subjects: [string, string][] = [
      ['English', 'ENG'],
      ['Hindi', 'HIN'],
      ['Mathematics', 'MATH'],
      ['Science', 'SCI'],
      ['Social Science', 'SST'],
      ['Computer Science', 'COMP'],
      ['Environmental Studies', 'EVS'],
      ['General Knowledge', 'GK'],
      ['Visual Arts', 'ART'],
      ['Physical Education & Yoga', 'PE'],
    ];
    for (const [name, code] of subjects) {
      insertSubj.run(name, code);
    }
  }

  if (currentYear) {
    db.prepare('INSERT OR IGNORE INTO timetable_settings (academic_year_id) VALUES (?)').run(currentYear.id);
  }

  const permCount = (db.prepare('SELECT COUNT(*) as c FROM role_permissions').get() as { c: number }).c;
  if (permCount === 0) {
    const defaults: [string, string, number][] = [
      ['admin', 'manage_users', 1],
      ['admin', 'manage_cms', 1],
      ['admin', 'publish_results', 1],
      ['admin', 'generate_timetable', 1],
      ['admin', 'manage_fees', 1],
      ['teacher', 'mark_attendance', 1],
      ['teacher', 'assign_homework', 1],
      ['teacher', 'enter_marks', 1],
      ['teacher', 'manage_lesson_plans', 1],
      ['student', 'submit_homework', 1],
      ['student', 'view_published_results', 1],
      ['parent', 'submit_leave_requests', 1],
      ['parent', 'book_ptm_slots', 1],
      ['parent', 'message_assigned_teachers', 1],
    ];
    const stmt = db.prepare('INSERT OR IGNORE INTO role_permissions (role, permission_key, is_allowed) VALUES (?, ?, ?)');
    for (const [role, key, allowed] of defaults) {
      stmt.run(role, key, allowed);
    }
  }

  const settingCount = (db.prepare('SELECT COUNT(*) as c FROM system_settings').get() as { c: number }).c;
  if (settingCount === 0) {
    const defaults: [string, string][] = [
      ['school_name', 'Vikas Valley Public School'],
      ['attendance_alert_threshold', '75'],
      ['fee_reminder_auto_notify', 'true'],
      ['homework_notifications', 'true'],
      ['demo_mode_notice', 'true'],
    ];
    const stmt = db.prepare('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of defaults) {
      stmt.run(k, v);
    }
  }
}

export function logAudit(params: {
  actorUserId?: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  details?: string;
}): void {
  try {
    db.prepare(
      'INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      params.actorUserId ?? null,
      params.actorName,
      params.actorRole,
      params.action,
      params.entityType,
      params.entityId !== undefined ? String(params.entityId) : '',
      params.details || ''
    );
  } catch {
    // Do not break user operation if audit log insert fails
  }
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createNotification(params: {
  userId: number;
  type: string;
  title: string;
  message: string;
  linkPath?: string;
}): void {
  const pref = db
    .prepare('SELECT in_app_enabled, email_enabled, sms_enabled, whatsapp_enabled FROM notification_preferences WHERE user_id = ?')
    .get(params.userId) as
    | { in_app_enabled: number; email_enabled: number; sms_enabled: number; whatsapp_enabled: number }
    | undefined;
  const inApp = pref ? pref.in_app_enabled === 1 : true;
  const info = db
    .prepare('INSERT INTO notifications (user_id, type, title, message, link_path, is_read) VALUES (?, ?, ?, ?, ?, ?)')
    .run(params.userId, params.type, params.title, params.message, params.linkPath || '', inApp ? 0 : 1);
  const notifId = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO notification_delivery_logs (notification_id, channel, status, detail) VALUES (?, ?, ?, ?)').run(
    notifId,
    'in_app',
    inApp ? 'delivered_in_app' : 'muted_by_user_preference',
    ''
  );
  if (pref?.email_enabled) {
    db.prepare('INSERT INTO notification_delivery_logs (notification_id, channel, status, detail) VALUES (?, ?, ?, ?)').run(
      notifId,
      'email',
      'skipped_unconfigured_provider',
      'SMTP/Email provider credentials not configured on server'
    );
  }
  if (pref?.sms_enabled) {
    db.prepare('INSERT INTO notification_delivery_logs (notification_id, channel, status, detail) VALUES (?, ?, ?, ?)').run(
      notifId,
      'sms',
      'skipped_unconfigured_provider',
      'SMS gateway credentials not configured on server'
    );
  }
  if (pref?.whatsapp_enabled) {
    db.prepare('INSERT INTO notification_delivery_logs (notification_id, channel, status, detail) VALUES (?, ?, ?, ?)').run(
      notifId,
      'whatsapp',
      'skipped_unconfigured_provider',
      'WhatsApp Business API credentials not configured on server'
    );
  }
}

export function computeGrade(marks: number, maxMarks: number): string {
  if (maxMarks <= 0) return 'N/A';
  const pct = (marks / maxMarks) * 100;
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}
