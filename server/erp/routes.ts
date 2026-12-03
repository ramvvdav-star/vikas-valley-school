import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import multer from 'multer';
import {
  AuthedRequest,
  assertParentOwnsStudent,
  assertTeacherAssignedToClass,
  authenticateUser,
  getAdminSetupState,
  requireAuth,
  signErpToken,
} from './auth.ts';
import {
  UPLOAD_DIR,
  computeGrade,
  createNotification,
  db,
  hashPassword,
  initDatabase,
  logAudit,
  verifyPassword,
} from './db.ts';
import { seedDemoEcosystem } from './demoSeed.ts';
import {
  computePeriodSchedule,
  generateOptimizedTimetable,
  getTimetableSettings,
  validateTimetableConflicts,
} from './timetableGenerator.ts';

initDatabase();

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX, TXT.'));
    }
  },
});

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function cleanMultiline(val: unknown, maxLen = 3000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parseIntId(val: unknown): number | null {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function getCurrentAcademicYear(): { id: number; name: string } {
  const row = db.prepare('SELECT id, name FROM academic_years WHERE is_current = 1 LIMIT 1').get() as
    | { id: number; name: string }
    | undefined;
  if (row) return row;
  const fallback = db.prepare('SELECT id, name FROM academic_years ORDER BY id DESC LIMIT 1').get() as {
    id: number;
    name: string;
  };
  return fallback;
}

function getLinkedParentIdsForStudent(studentUserId: number): number[] {
  const rows = db
    .prepare('SELECT parent_user_id FROM parent_student_links WHERE student_user_id = ?')
    .all(studentUserId) as { parent_user_id: number }[];
  return rows.map((r) => r.parent_user_id);
}

function getStudentSummary(studentUserId: number) {
  return db
    .prepare(
      `SELECT u.id as userId, u.username, u.full_name as fullName, u.email, u.phone,
              sp.admission_no as admissionNo, sp.roll_no as rollNo, sp.class_id as classId,
              sp.academic_year_id as academicYearId, sp.dob, sp.photo_url as photoUrl,
              sp.guardian_name as guardianName, sp.guardian_phone as guardianPhone,
              c.name as className, c.section as section,
              ay.name as academicYear,
              ct.full_name as classTeacherName, ct.id as classTeacherUserId
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       JOIN classes c ON c.id = sp.class_id
       JOIN academic_years ay ON ay.id = sp.academic_year_id
       LEFT JOIN users ct ON ct.id = c.class_teacher_user_id
       WHERE u.id = ? AND u.role = 'student'`
    )
    .get(studentUserId) as Record<string, unknown> | undefined;
}

function buildAttendanceBundle(studentUserId: number, month?: string, academicYearId?: number | null) {
  const allRecords = db
    .prepare(
      `SELECT ar.id, ar.date, ar.status, ar.remarks, ay.name as academicYear
       FROM attendance_records ar
       JOIN academic_years ay ON ay.id = ar.academic_year_id
       WHERE ar.student_user_id = ? ${academicYearId ? 'AND ar.academic_year_id = ?' : ''}
       ORDER BY ar.date DESC`
    )
    .all(...(academicYearId ? [studentUserId, academicYearId] : [studentUserId])) as {
    id: number;
    date: string;
    status: 'present' | 'absent' | 'late' | 'half_day' | 'approved_leave';
    remarks: string;
    academicYear: string;
  }[];

  const filtered = month ? allRecords.filter((r) => r.date.startsWith(month)) : allRecords;
  const summarize = (list: typeof allRecords) => {
    const total = list.length;
    const present = list.filter((r) => r.status === 'present').length;
    const absent = list.filter((r) => r.status === 'absent').length;
    const late = list.filter((r) => r.status === 'late').length;
    const halfDay = list.filter((r) => r.status === 'half_day').length;
    const approvedLeave = list.filter((r) => r.status === 'approved_leave').length;
    const effectivePresent = present + late + halfDay * 0.5;
    const percentage = total > 0 ? Math.round((effectivePresent / total) * 1000) / 10 : 0;
    return { total, present, absent, late, halfDay, approvedLeave, percentage };
  };

  const byMonthMap = new Map<string, typeof allRecords>();
  for (const r of allRecords) {
    const m = r.date.slice(0, 7);
    if (!byMonthMap.has(m)) byMonthMap.set(m, []);
    byMonthMap.get(m)!.push(r);
  }
  const monthlyTrend = Array.from(byMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([m, list]) => ({ month: m, ...summarize(list) }));

  const today = new Date().toISOString().slice(0, 10);
  const todayRecord = allRecords.find((r) => r.date === today) || null;
  return {
    overall: summarize(allRecords),
    filteredSummary: summarize(filtered),
    records: filtered,
    monthlyTrend,
    todayRecord,
  };
}

function buildPublishedResultsBundle(studentUserId: number) {
  const publishedExams = db
    .prepare(
      `SELECT e.id, e.name, e.start_date as startDate, e.end_date as endDate, ay.name as academicYear
       FROM examinations e
       JOIN academic_years ay ON ay.id = e.academic_year_id
       WHERE e.results_published = 1
         AND EXISTS (SELECT 1 FROM exam_marks em WHERE em.exam_id = e.id AND em.student_user_id = ?)
       ORDER BY e.start_date ASC`
    )
    .all(studentUserId) as { id: number; name: string; startDate: string; endDate: string; academicYear: string }[];

  const examResults = publishedExams.map((exam) => {
    const subjects = db
      .prepare(
        `SELECT em.subject_id as subjectId, s.name as subjectName, s.code as subjectCode,
                em.marks_obtained as marksObtained, em.max_marks as maxMarks, em.grade, em.teacher_remark as teacherRemark
         FROM exam_marks em
         JOIN subjects s ON s.id = em.subject_id
         WHERE em.exam_id = ? AND em.student_user_id = ?
         ORDER BY s.name ASC`
      )
      .all(exam.id, studentUserId) as {
      subjectId: number;
      subjectName: string;
      subjectCode: string;
      marksObtained: number;
      maxMarks: number;
      grade: string;
      teacherRemark: string;
    }[];
    const totalObtained = subjects.reduce((acc, s) => acc + s.marksObtained, 0);
    const totalMax = subjects.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    return {
      ...exam,
      subjects,
      totalObtained,
      totalMax,
      percentage,
      overallGrade: computeGrade(totalObtained, totalMax),
    };
  });

  const latest = examResults[examResults.length - 1] || null;
  const strengths = latest
    ? [...latest.subjects].sort((a, b) => b.marksObtained / b.maxMarks - a.marksObtained / a.maxMarks).slice(0, 2)
    : [];
  const improvementAreas = latest
    ? [...latest.subjects]
        .filter((s) => s.marksObtained / s.maxMarks < 0.7)
        .sort((a, b) => a.marksObtained / a.maxMarks - b.marksObtained / b.maxMarks)
        .slice(0, 2)
    : [];
  return { examResults, latest, strengths, improvementAreas };
}

export function createErpRouter(): Router {
  const router = Router();
  router.use(express.json({ limit: '512kb' }));

  // ===========================================================================
  // 1. AUTHENTICATION & PASSWORD MANAGEMENT
  // ===========================================================================
  router.get('/auth/status', (_req, res) => {
    res.json({ adminSetupState: getAdminSetupState() });
  });

  router.post('/auth/bootstrap-admin', (req, res) => {
    if (getAdminSetupState() !== 'needs_setup') {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const fullName = cleanStr(body.fullName, 120) || 'School Administrator';
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Administrator password must be between 8 and 128 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const info = db
      .prepare(
        "INSERT INTO users (username, full_name, role, email, password_salt, password_hash) VALUES ('admin', ?, 'admin', 'office@vikasvalleypublicschool.edu.in', ?, ?)"
      )
      .run(fullName, salt, hash);
    const userId = Number(info.lastInsertRowid);
    const sessionUser = { userId, username: 'admin', fullName, role: 'admin' as const };
    logAudit({
      actorUserId: userId,
      actorName: fullName,
      actorRole: 'admin',
      action: 'BOOTSTRAP_ADMIN',
      entityType: 'user',
      entityId: userId,
      details: 'Initial administrator account claimed.',
    });
    res.status(201).json({ token: signErpToken(sessionUser), user: sessionUser, adminSetupState: 'claimed' });
  });

  router.post('/auth/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const username = cleanStr(body.username, 120);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const user = authenticateUser(username, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials or inactive account.' });
      return;
    }
    res.json({ token: signErpToken(user), user });
  });

  router.get('/auth/me', requireAuth(), (req: AuthedRequest, res) => {
    const user = req.user!;
    let profile: Record<string, unknown> | null = null;
    if (user.role === 'student') {
      profile = getStudentSummary(user.userId) || null;
    } else if (user.role === 'teacher') {
      profile =
        (db
          .prepare(
            `SELECT tp.employee_code as employeeCode, tp.designation, tp.qualification, tp.photo_url as photoUrl,
                    u.email, u.phone
             FROM users u LEFT JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.id = ?`
          )
          .get(user.userId) as Record<string, unknown> | undefined) || null;
    } else if (user.role === 'parent') {
      profile =
        (db
          .prepare(
            `SELECT pp.relationship, pp.occupation, pp.phone, pp.email, pp.address
             FROM parent_profiles pp WHERE pp.user_id = ?`
          )
          .get(user.userId) as Record<string, unknown> | undefined) || null;
    }
    res.json({ user, profile });
  });

  router.post('/auth/change-password', requireAuth(), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    const row = db
      .prepare('SELECT password_salt, password_hash FROM users WHERE id = ?')
      .get(req.user!.userId) as { password_salt: string; password_hash: string } | undefined;
    if (!row || !verifyPassword(currentPassword, row.password_salt, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, must_reset_password = 0 WHERE id = ?').run(
      salt,
      hash,
      req.user!.userId
    );
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: 'CHANGE_PASSWORD',
      entityType: 'user',
      entityId: req.user!.userId,
    });
    res.json({ success: true });
  });

  router.post('/auth/reset-request', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const username = cleanStr(body.username, 120);
    const note = cleanStr(body.note, 300);
    if (!username) {
      res.status(400).json({ error: 'Please provide your Admission ID or Username.' });
      return;
    }
    const matched = db
      .prepare("SELECT id FROM users WHERE lower(username) = ? AND role != 'admin'")
      .get(username.toLowerCase()) as { id: number } | undefined;
    db.prepare('INSERT INTO password_reset_requests (user_id, username_attempted, note) VALUES (?, ?, ?)').run(
      matched?.id ?? null,
      username,
      note
    );
    res.status(201).json({
      success: true,
      message: 'Your password reset request has been logged for School Administration approval.',
    });
  });

  // ===========================================================================
  // 2. FILE UPLOAD & AUTHORIZED DOWNLOAD
  // ===========================================================================
  router.post('/files/upload', requireAuth('admin', 'teacher', 'student', 'parent'), (req: AuthedRequest, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'File upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file attached.' });
        return;
      }
      const user = req.user!;
      const visibilityRaw = cleanStr(req.body?.visibility, 20);
      let visibility: 'school' | 'class' | 'private' = 'private';
      let targetClassId: number | null = parseIntId(req.body?.targetClassId);
      let targetStudentUserId: number | null = parseIntId(req.body?.targetStudentUserId);

      if (user.role === 'admin' || user.role === 'teacher') {
        visibility = visibilityRaw === 'school' || visibilityRaw === 'class' ? visibilityRaw : 'private';
      } else if (user.role === 'student') {
        visibility = 'private';
        targetStudentUserId = user.userId;
        targetClassId = null;
      } else if (user.role === 'parent') {
        visibility = 'private';
        if (!targetStudentUserId || !assertParentOwnsStudent(user.userId, targetStudentUserId)) {
          fs.unlinkSync(req.file.path);
          res.status(403).json({ error: 'Parents can only upload attachments for linked children.' });
          return;
        }
        targetClassId = null;
      }

      const fileId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO uploaded_files
         (id, original_name, stored_name, mime_type, size_bytes, uploaded_by_user_id, visibility, target_class_id, target_student_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        fileId,
        cleanStr(req.file.originalname, 200) || 'attachment',
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        user.userId,
        visibility,
        targetClassId,
        targetStudentUserId
      );
      res.status(201).json({
        fileId,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
      });
    });
  });

  router.get('/files/:fileId', requireAuth(), (req: AuthedRequest, res) => {
    const fileId = cleanStr(req.params.fileId, 80);
    const fileRow = db.prepare('SELECT * FROM uploaded_files WHERE id = ?').get(fileId) as
      | {
          id: string;
          original_name: string;
          stored_name: string;
          mime_type: string;
          uploaded_by_user_id: number;
          visibility: 'school' | 'class' | 'private';
          target_class_id: number | null;
          target_student_user_id: number | null;
        }
      | undefined;
    if (!fileRow) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const user = req.user!;
    let allowed = false;
    if (user.role === 'admin' || fileRow.uploaded_by_user_id === user.userId || fileRow.visibility === 'school') {
      allowed = true;
    } else if (user.role === 'teacher') {
      if (fileRow.visibility === 'class' && fileRow.target_class_id) {
        allowed = assertTeacherAssignedToClass(user.userId, fileRow.target_class_id);
      } else if (fileRow.target_student_user_id) {
        const sp = db
          .prepare('SELECT class_id FROM student_profiles WHERE user_id = ?')
          .get(fileRow.target_student_user_id) as { class_id: number } | undefined;
        allowed = sp ? assertTeacherAssignedToClass(user.userId, sp.class_id) : false;
      }
    } else if (user.role === 'student') {
      const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(user.userId) as
        | { class_id: number }
        | undefined;
      if (fileRow.visibility === 'class' && sp && fileRow.target_class_id === sp.class_id) {
        allowed = true;
      } else if (fileRow.target_student_user_id === user.userId) {
        allowed = true;
      }
    } else if (user.role === 'parent') {
      if (fileRow.target_student_user_id && assertParentOwnsStudent(user.userId, fileRow.target_student_user_id)) {
        allowed = true;
      } else if (fileRow.visibility === 'class' && fileRow.target_class_id) {
        const childInClass = db
          .prepare(
            `SELECT psl.id FROM parent_student_links psl
             JOIN student_profiles sp ON sp.user_id = psl.student_user_id
             WHERE psl.parent_user_id = ? AND sp.class_id = ?`
          )
          .get(user.userId, fileRow.target_class_id);
        allowed = Boolean(childInClass);
      }
    }

    if (!allowed) {
      res.status(403).json({ error: 'You do not have permission to access this file.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, fileRow.stored_name);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Stored file not found on server.' });
      return;
    }
    res.setHeader('Content-Type', fileRow.mime_type);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileRow.original_name.replace(/[^a-zA-Z0-9._ -]/g, '_')}"`
    );
    res.sendFile(resolvedPath);
  });

  // ===========================================================================
  // 3. SHARED CATALOG, NOTIFICATIONS, NOTICES & CALENDAR
  // ===========================================================================
  router.get('/shared/catalog', requireAuth(), (_req, res) => {
    const academicYears = db.prepare('SELECT id, name, is_current as isCurrent FROM academic_years ORDER BY id DESC').all();
    const currentYear = getCurrentAcademicYear();
    const classes = db
      .prepare(
        `SELECT c.id, c.name, c.section, c.academic_year_id as academicYearId,
                c.class_teacher_user_id as classTeacherUserId, u.full_name as classTeacherName
         FROM classes c
         LEFT JOIN users u ON u.id = c.class_teacher_user_id
         WHERE c.academic_year_id = ?
         ORDER BY c.id ASC`
      )
      .all(currentYear.id);
    const subjects = db.prepare('SELECT id, name, code FROM subjects ORDER BY name ASC').all();
    res.json({ academicYears, currentYear, classes, subjects });
  });

  router.get('/shared/notifications', requireAuth(), (req: AuthedRequest, res) => {
    const notifications = db
      .prepare('SELECT id, type, title, message, link_path as linkPath, is_read as isRead, created_at as createdAt FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 60')
      .all(req.user!.userId);
    const unreadCount = (
      db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user!.userId) as {
        c: number;
      }
    ).c;
    const preferences = db
      .prepare(
        'SELECT in_app_enabled as inAppEnabled, email_enabled as emailEnabled, sms_enabled as smsEnabled, whatsapp_enabled as whatsappEnabled FROM notification_preferences WHERE user_id = ?'
      )
      .get(req.user!.userId) || { inAppEnabled: 1, emailEnabled: 0, smsEnabled: 0, whatsappEnabled: 0 };
    const deliveryLogs = db
      .prepare(
        `SELECT ndl.id, ndl.channel, ndl.status, ndl.detail, ndl.created_at as createdAt, n.title as notificationTitle
         FROM notification_delivery_logs ndl
         JOIN notifications n ON n.id = ndl.notification_id
         WHERE n.user_id = ?
         ORDER BY ndl.id DESC LIMIT 30`
      )
      .all(req.user!.userId);
    res.json({ notifications, unreadCount, preferences, deliveryLogs });
  });

  router.patch('/shared/notifications/:id/read', requireAuth(), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid notification id.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.userId);
    res.json({ success: true });
  });

  router.post('/shared/notifications/read-all', requireAuth(), (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.userId);
    res.json({ success: true });
  });

  router.put('/shared/notification-preferences', requireAuth(), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const inApp = body.inAppEnabled ? 1 : 0;
    const email = body.emailEnabled ? 1 : 0;
    const sms = body.smsEnabled ? 1 : 0;
    const whatsapp = body.whatsappEnabled ? 1 : 0;
    db.prepare(
      `INSERT INTO notification_preferences (user_id, in_app_enabled, email_enabled, sms_enabled, whatsapp_enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         in_app_enabled = excluded.in_app_enabled,
         email_enabled = excluded.email_enabled,
         sms_enabled = excluded.sms_enabled,
         whatsapp_enabled = excluded.whatsapp_enabled,
         updated_at = datetime('now')`
    ).run(req.user!.userId, inApp, email, sms, whatsapp);
    res.json({
      preferences: { inAppEnabled: inApp, emailEnabled: email, smsEnabled: sms, whatsappEnabled: whatsapp },
      providerWarning:
        email || sms || whatsapp
          ? 'External Email/SMS/WhatsApp providers are not configured; notifications continue in-app.'
          : null,
    });
  });

  router.get('/shared/notices', requireAuth(), (req: AuthedRequest, res) => {
    const user = req.user!;
    let notices: unknown[] = [];
    if (user.role === 'admin') {
      notices = db
        .prepare(
          `SELECT n.id, n.title, n.category, n.audience, n.target_class_id as targetClassId,
                  n.body, n.attachment_file_id as attachmentFileId, n.created_at as createdAt,
                  u.full_name as authorName, c.name as targetClassName, c.section as targetSection,
                  uf.original_name as attachmentName
           FROM notices n
           JOIN users u ON u.id = n.created_by_user_id
           LEFT JOIN classes c ON c.id = n.target_class_id
           LEFT JOIN uploaded_files uf ON uf.id = n.attachment_file_id
           ORDER BY n.id DESC`
        )
        .all();
    } else if (user.role === 'teacher') {
      notices = db
        .prepare(
          `SELECT DISTINCT n.id, n.title, n.category, n.audience, n.target_class_id as targetClassId,
                  n.body, n.attachment_file_id as attachmentFileId, n.created_at as createdAt,
                  u.full_name as authorName, c.name as targetClassName, c.section as targetSection,
                  uf.original_name as attachmentName
           FROM notices n
           JOIN users u ON u.id = n.created_by_user_id
           LEFT JOIN classes c ON c.id = n.target_class_id
           LEFT JOIN uploaded_files uf ON uf.id = n.attachment_file_id
           WHERE n.audience IN ('all','teachers')
              OR (n.audience = 'class' AND n.target_class_id IN (
                    SELECT class_id FROM teacher_assignments WHERE teacher_user_id = ?
                    UNION SELECT id FROM classes WHERE class_teacher_user_id = ?
                 ))
           ORDER BY n.id DESC`
        )
        .all(user.userId, user.userId);
    } else if (user.role === 'student') {
      const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(user.userId) as
        | { class_id: number }
        | undefined;
      notices = db
        .prepare(
          `SELECT n.id, n.title, n.category, n.audience, n.target_class_id as targetClassId,
                  n.body, n.attachment_file_id as attachmentFileId, n.created_at as createdAt,
                  u.full_name as authorName, c.name as targetClassName, c.section as targetSection,
                  uf.original_name as attachmentName
           FROM notices n
           JOIN users u ON u.id = n.created_by_user_id
           LEFT JOIN classes c ON c.id = n.target_class_id
           LEFT JOIN uploaded_files uf ON uf.id = n.attachment_file_id
           WHERE n.audience IN ('all','students')
              OR (n.audience = 'class' AND n.target_class_id = ?)
           ORDER BY n.id DESC`
        )
        .all(sp?.class_id ?? -1);
    } else if (user.role === 'parent') {
      notices = db
        .prepare(
          `SELECT DISTINCT n.id, n.title, n.category, n.audience, n.target_class_id as targetClassId,
                  n.body, n.attachment_file_id as attachmentFileId, n.created_at as createdAt,
                  u.full_name as authorName, c.name as targetClassName, c.section as targetSection,
                  uf.original_name as attachmentName
           FROM notices n
           JOIN users u ON u.id = n.created_by_user_id
           LEFT JOIN classes c ON c.id = n.target_class_id
           LEFT JOIN uploaded_files uf ON uf.id = n.attachment_file_id
           WHERE n.audience IN ('all','parents')
              OR (n.audience = 'class' AND n.target_class_id IN (
                    SELECT sp.class_id FROM parent_student_links psl
                    JOIN student_profiles sp ON sp.user_id = psl.student_user_id
                    WHERE psl.parent_user_id = ?
                 ))
           ORDER BY n.id DESC`
        )
        .all(user.userId);
    }
    res.json({ notices });
  });

  router.get('/shared/calendar', requireAuth(), (_req: AuthedRequest, res) => {
    const events = db
      .prepare(
        `SELECT id, title, event_date as eventDate, end_date as endDate, category, description
         FROM calendar_events ORDER BY event_date ASC`
      )
      .all();
    res.json({ events });
  });

  // ===========================================================================
  // 4. ADMIN PORTAL ROUTES
  // ===========================================================================
  router.get('/admin/overview', requireAuth('admin'), (_req, res) => {
    const year = getCurrentAcademicYear();
    const totalStudents = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND is_active = 1").get() as { c: number }).c;
    const totalTeachers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'teacher' AND is_active = 1").get() as { c: number }).c;
    const totalParents = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'parent' AND is_active = 1").get() as { c: number }).c;
    const totalClasses = (db.prepare('SELECT COUNT(*) as c FROM classes WHERE academic_year_id = ?').get(year.id) as { c: number }).c;
    const pendingLeaves = (db.prepare("SELECT COUNT(*) as c FROM student_leave_requests WHERE status = 'pending'").get() as { c: number }).c;
    const pendingStaffLeaves = (db.prepare("SELECT COUNT(*) as c FROM staff_leave_requests WHERE status = 'pending'").get() as { c: number }).c;
    const pendingResets = (db.prepare("SELECT COUNT(*) as c FROM password_reset_requests WHERE status = 'pending'").get() as { c: number }).c;
    const pendingAdmissions = (db.prepare("SELECT COUNT(*) as c FROM admission_applications WHERE status = 'pending'").get() as { c: number }).c;

    const today = new Date().toISOString().slice(0, 10);
    const todayAttendance = db
      .prepare('SELECT status, COUNT(*) as count FROM attendance_records WHERE date = ? GROUP BY status')
      .all(today);

    const classDistribution = db
      .prepare(
        `SELECT c.id, c.name || ' ' || c.section as className, COUNT(sp.id) as studentCount
         FROM classes c
         LEFT JOIN student_profiles sp ON sp.class_id = c.id
         LEFT JOIN users u ON u.id = sp.user_id AND u.is_active = 1
         WHERE c.academic_year_id = ?
         GROUP BY c.id
         ORDER BY c.id ASC`
      )
      .all(year.id);

    const feeTotals = db
      .prepare(
        `SELECT COALESCE(SUM(fa.annual_fee_amount), 0) as totalBilled,
                COALESCE((SELECT SUM(fp.amount_paid) FROM fee_payments fp JOIN fee_accounts fa2 ON fa2.id = fp.fee_account_id WHERE fa2.academic_year_id = ?), 0) as totalCollected
         FROM fee_accounts fa WHERE fa.academic_year_id = ?`
      )
      .get(year.id, year.id) as { totalBilled: number; totalCollected: number };

    const recentAuditLogs = db
      .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 12')
      .all();

    res.json({
      stats: {
        totalStudents,
        totalTeachers,
        totalParents,
        totalClasses,
        pendingLeaves: pendingLeaves + pendingStaffLeaves,
        pendingResets,
        pendingAdmissions,
        totalBilledFees: feeTotals.totalBilled,
        totalCollectedFees: feeTotals.totalCollected,
      },
      todayAttendance,
      classDistribution,
      recentAuditLogs,
    });
  });

  router.post('/admin/seed-demo', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const demoPassword = cleanStr(body.demoPassword, 64) || 'VikasDemo@2026';
    if (demoPassword.length < 6) {
      res.status(400).json({ error: 'Demo account password must be at least 6 characters.' });
      return;
    }
    const result = seedDemoEcosystem({ adminUserId: req.user!.userId, demoPassword });
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'SEED_DEMO_ECOSYSTEM',
      entityType: 'system',
      details: `Created ${result.createdTeachers} teachers, ${result.createdStudents} students, ${result.createdParents} parents.`,
    });
    res.status(201).json(result);
  });

  router.get('/admin/users', requireAuth('admin'), (_req, res) => {
    const teachers = db
      .prepare(
        `SELECT u.id as userId, u.username, u.full_name as fullName, u.email, u.phone, u.is_active as isActive,
                tp.employee_code as employeeCode, tp.designation, tp.qualification
         FROM users u
         LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
         WHERE u.role = 'teacher'
         ORDER BY u.full_name ASC`
      )
      .all();
    const teacherAssignments = db
      .prepare(
        `SELECT ta.id, ta.teacher_user_id as teacherUserId, ta.class_id as classId, ta.subject_id as subjectId,
                c.name as className, c.section, s.name as subjectName
         FROM teacher_assignments ta
         JOIN classes c ON c.id = ta.class_id
         JOIN subjects s ON s.id = ta.subject_id
         ORDER BY c.id ASC, s.name ASC`
      )
      .all();
    const students = db
      .prepare(
        `SELECT u.id as userId, u.username, u.full_name as fullName, u.email, u.phone, u.is_active as isActive,
                sp.admission_no as admissionNo, sp.roll_no as rollNo, sp.class_id as classId,
                sp.dob, sp.guardian_name as guardianName, sp.guardian_phone as guardianPhone,
                c.name as className, c.section
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         JOIN classes c ON c.id = sp.class_id
         ORDER BY c.id ASC, sp.roll_no ASC`
      )
      .all();
    const parents = db
      .prepare(
        `SELECT u.id as userId, u.username, u.full_name as fullName, u.email, u.phone, u.is_active as isActive,
                pp.relationship, pp.occupation, pp.address
         FROM users u
         LEFT JOIN parent_profiles pp ON pp.user_id = u.id
         WHERE u.role = 'parent'
         ORDER BY u.full_name ASC`
      )
      .all();
    const parentLinks = db
      .prepare(
        `SELECT psl.id, psl.parent_user_id as parentUserId, psl.student_user_id as studentUserId,
                psl.relationship, su.full_name as studentName, sp.admission_no as admissionNo,
                c.name as className, c.section
         FROM parent_student_links psl
         JOIN users su ON su.id = psl.student_user_id
         JOIN student_profiles sp ON sp.user_id = su.id
         JOIN classes c ON c.id = sp.class_id`
      )
      .all();
    const resetRequests = db
      .prepare(
        `SELECT id, user_id as userId, username_attempted as usernameAttempted, note, status, created_at as createdAt
         FROM password_reset_requests ORDER BY id DESC LIMIT 40`
      )
      .all();
    res.json({ teachers, teacherAssignments, students, parents, parentLinks, resetRequests });
  });

  router.patch('/admin/users/:id/toggle-active', requireAuth('admin'), (req: AuthedRequest, res) => {
    const userId = parseIntId(req.params.id);
    if (!userId || userId === req.user!.userId) {
      res.status(400).json({ error: 'Cannot change status for this user.' });
      return;
    }
    const row = db.prepare('SELECT id, is_active, full_name FROM users WHERE id = ?').get(userId) as
      | { id: number; is_active: number; full_name: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const next = row.is_active === 1 ? 0 : 1;
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(next, userId);
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: next ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      entityType: 'user',
      entityId: userId,
      details: row.full_name,
    });
    res.json({ isActive: next });
  });

  router.post('/admin/teachers', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = cleanStr(body.fullName, 120);
    const username = cleanStr(body.username, 80);
    const employeeCode = cleanStr(body.employeeCode, 40);
    const designation = cleanStr(body.designation, 80) || 'Teacher';
    const qualification = cleanStr(body.qualification, 120);
    const phone = cleanStr(body.phone, 24);
    const email = cleanStr(body.email, 140);
    const password = typeof body.password === 'string' ? body.password : '';
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const makeClassTeacher = Boolean(body.makeClassTeacher);

    if (fullName.length < 2 || username.length < 2 || !employeeCode || password.length < 6) {
      res.status(400).json({ error: 'Name, username, employee code, and password (6+ chars) are required.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    try {
      const info = db
        .prepare(
          "INSERT INTO users (username, full_name, role, email, phone, password_salt, password_hash) VALUES (?, ?, 'teacher', ?, ?, ?, ?)"
        )
        .run(username, fullName, email, phone, salt, hash);
      const userId = Number(info.lastInsertRowid);
      db.prepare(
        'INSERT INTO teacher_profiles (user_id, employee_code, designation, qualification) VALUES (?, ?, ?, ?)'
      ).run(userId, employeeCode, designation, qualification);
      const year = getCurrentAcademicYear();
      if (classId && subjectId) {
        db.prepare(
          'INSERT OR IGNORE INTO teacher_assignments (teacher_user_id, class_id, subject_id, academic_year_id) VALUES (?, ?, ?, ?)'
        ).run(userId, classId, subjectId, year.id);
      }
      if (makeClassTeacher && classId) {
        db.prepare('UPDATE classes SET class_teacher_user_id = ? WHERE id = ?').run(userId, classId);
      }
      logAudit({
        actorUserId: req.user!.userId,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        action: 'CREATE_TEACHER',
        entityType: 'teacher',
        entityId: userId,
        details: `${fullName} (${employeeCode})`,
      });
      res.status(201).json({ userId, username, fullName });
    } catch (err) {
      res.status(409).json({
        error: (err as Error).message.includes('UNIQUE')
          ? 'Username or employee code already exists.'
          : 'Failed to create teacher.',
      });
    }
  });

  router.post('/admin/teacher-assignments', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const teacherUserId = parseIntId(body.teacherUserId);
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const makeClassTeacher = Boolean(body.makeClassTeacher);
    if (!teacherUserId || !classId || !subjectId) {
      res.status(400).json({ error: 'Teacher, class, and subject are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      'INSERT OR IGNORE INTO teacher_assignments (teacher_user_id, class_id, subject_id, academic_year_id) VALUES (?, ?, ?, ?)'
    ).run(teacherUserId, classId, subjectId, year.id);
    if (makeClassTeacher) {
      db.prepare('UPDATE classes SET class_teacher_user_id = ? WHERE id = ?').run(teacherUserId, classId);
    }
    res.status(201).json({ success: true });
  });

  router.delete('/admin/teacher-assignments/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM teacher_assignments WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.post('/admin/students', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = cleanStr(body.fullName, 120);
    const admissionNo = cleanStr(body.admissionNo, 60);
    const rollNo = cleanStr(body.rollNo, 20);
    const classId = parseIntId(body.classId);
    const dob = cleanStr(body.dob, 20);
    const guardianName = cleanStr(body.guardianName, 120);
    const guardianPhone = cleanStr(body.guardianPhone, 24);
    const password = typeof body.password === 'string' ? body.password : '';
    if (fullName.length < 2 || !admissionNo || !rollNo || !classId || password.length < 6) {
      res.status(400).json({ error: 'Student name, admission no, roll no, class, and password (6+ chars) required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const { salt, hash } = hashPassword(password);
    try {
      const info = db
        .prepare(
          "INSERT INTO users (username, full_name, role, phone, password_salt, password_hash) VALUES (?, ?, 'student', ?, ?, ?)"
        )
        .run(admissionNo, fullName, guardianPhone, salt, hash);
      const userId = Number(info.lastInsertRowid);
      db.prepare(
        `INSERT INTO student_profiles (user_id, admission_no, roll_no, class_id, academic_year_id, dob, guardian_name, guardian_phone)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, admissionNo, rollNo, classId, year.id, dob, guardianName, guardianPhone);
      logAudit({
        actorUserId: req.user!.userId,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        action: 'CREATE_STUDENT',
        entityType: 'student',
        entityId: userId,
        details: `${fullName} (${admissionNo})`,
      });
      res.status(201).json({ userId, admissionNo, fullName });
    } catch (err) {
      res.status(409).json({
        error: (err as Error).message.includes('UNIQUE')
          ? 'Admission number already exists.'
          : 'Failed to create student.',
      });
    }
  });

  router.put('/admin/students/:id', requireAuth('admin'), (req: AuthedRequest, res) => {
    const userId = parseIntId(req.params.id);
    if (!userId) {
      res.status(400).json({ error: 'Invalid student id.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const fullName = cleanStr(body.fullName, 120);
    const rollNo = cleanStr(body.rollNo, 20);
    const classId = parseIntId(body.classId);
    const guardianName = cleanStr(body.guardianName, 120);
    const guardianPhone = cleanStr(body.guardianPhone, 24);
    if (fullName) {
      db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(fullName, guardianPhone, userId);
    }
    if (rollNo && classId) {
      db.prepare(
        'UPDATE student_profiles SET roll_no = ?, class_id = ?, guardian_name = ?, guardian_phone = ? WHERE user_id = ?'
      ).run(rollNo, classId, guardianName, guardianPhone, userId);
    }
    res.json({ success: true });
  });

  router.post('/admin/parents', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = cleanStr(body.fullName, 120);
    const username = cleanStr(body.username, 80);
    const phone = cleanStr(body.phone, 24);
    const email = cleanStr(body.email, 140);
    const relationship = cleanStr(body.relationship, 40) || 'Parent';
    const occupation = cleanStr(body.occupation, 80);
    const address = cleanStr(body.address, 300);
    const password = typeof body.password === 'string' ? body.password : '';
    const studentIdsRaw = Array.isArray(body.studentUserIds) ? body.studentUserIds : [];
    if (fullName.length < 2 || username.length < 2 || password.length < 6) {
      res.status(400).json({ error: 'Parent name, username, and password (6+ chars) are required.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    try {
      const info = db
        .prepare(
          "INSERT INTO users (username, full_name, role, email, phone, password_salt, password_hash) VALUES (?, ?, 'parent', ?, ?, ?, ?)"
        )
        .run(username, fullName, email, phone, salt, hash);
      const parentUserId = Number(info.lastInsertRowid);
      db.prepare(
        'INSERT INTO parent_profiles (user_id, relationship, occupation, phone, email, address) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(parentUserId, relationship, occupation, phone, email, address);
      const linkStmt = db.prepare(
        'INSERT OR IGNORE INTO parent_student_links (parent_user_id, student_user_id, relationship) VALUES (?, ?, ?)'
      );
      for (const sid of studentIdsRaw) {
        const studentUserId = parseIntId(sid);
        if (studentUserId) {
          linkStmt.run(parentUserId, studentUserId, relationship);
        }
      }
      logAudit({
        actorUserId: req.user!.userId,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        action: 'CREATE_PARENT',
        entityType: 'parent',
        entityId: parentUserId,
        details: fullName,
      });
      res.status(201).json({ userId: parentUserId, username, fullName });
    } catch (err) {
      res.status(409).json({
        error: (err as Error).message.includes('UNIQUE') ? 'Parent username already exists.' : 'Failed to create parent account.',
      });
    }
  });

  router.post('/admin/parent-links', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const parentUserId = parseIntId(body.parentUserId);
    const studentUserId = parseIntId(body.studentUserId);
    const relationship = cleanStr(body.relationship, 40) || 'Parent';
    if (!parentUserId || !studentUserId) {
      res.status(400).json({ error: 'Both parent and student are required.' });
      return;
    }
    db.prepare(
      'INSERT OR IGNORE INTO parent_student_links (parent_user_id, student_user_id, relationship) VALUES (?, ?, ?)'
    ).run(parentUserId, studentUserId, relationship);
    res.status(201).json({ success: true });
  });

  router.delete('/admin/parent-links/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM parent_student_links WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.post('/admin/reset-user-password', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const userId = parseIntId(body.userId);
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const requestId = parseIntId(body.requestId);
    if (!userId || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid user and password (6+ chars) are required.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, must_reset_password = 1 WHERE id = ?').run(
      salt,
      hash,
      userId
    );
    if (requestId) {
      db.prepare("UPDATE password_reset_requests SET status = 'resolved', resolved_by_user_id = ? WHERE id = ?").run(
        req.user!.userId,
        requestId
      );
    }
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'RESET_USER_PASSWORD',
      entityType: 'user',
      entityId: userId,
    });
    res.json({ success: true });
  });

  // Classes & Subjects
  router.post('/admin/classes', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanStr(body.name, 50);
    const section = cleanStr(body.section, 40);
    const classTeacherUserId = parseIntId(body.classTeacherUserId);
    if (!name || !section) {
      res.status(400).json({ error: 'Class name and section are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    try {
      const info = db
        .prepare('INSERT INTO classes (name, section, academic_year_id, class_teacher_user_id) VALUES (?, ?, ?, ?)')
        .run(name, section, year.id, classTeacherUserId);
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Class and section already exist for this academic year.' });
    }
  });

  router.post('/admin/subjects', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanStr(body.name, 80);
    const code = cleanStr(body.code, 16).toUpperCase();
    if (!name || !code) {
      res.status(400).json({ error: 'Subject name and short code are required.' });
      return;
    }
    try {
      const info = db.prepare('INSERT INTO subjects (name, code) VALUES (?, ?)').run(name, code);
      res.status(201).json({ id: Number(info.lastInsertRowid), name, code });
    } catch {
      res.status(409).json({ error: 'Subject name or code already exists.' });
    }
  });

  // Timetable Management, Automatic Generator & Conflict Validation
  router.get('/admin/timetable/settings', requireAuth('admin'), (_req, res) => {
    const year = getCurrentAcademicYear();
    const settings = getTimetableSettings(year.id);
    const periodSchedule = computePeriodSchedule(settings);
    const requirements = db
      .prepare(
        `SELECT r.*, c.name as className, c.section, s.name as subjectName, s.code as subjectCode, u.full_name as teacherName
         FROM class_subject_requirements r
         JOIN classes c ON c.id = r.class_id
         JOIN subjects s ON s.id = r.subject_id
         LEFT JOIN users u ON u.id = r.preferred_teacher_user_id
         WHERE r.academic_year_id = ?
         ORDER BY c.id ASC, s.name ASC`
      )
      .all(year.id);
    const availability = db
      .prepare('SELECT teacher_user_id as teacherUserId, day_of_week as dayOfWeek, period_no as periodNo, is_available as isAvailable FROM teacher_availability')
      .all();
    res.json({ settings, periodSchedule, requirements, availability });
  });

  router.put('/admin/timetable/settings', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const year = getCurrentAcademicYear();
    const periodsPerDay = Math.min(10, Math.max(4, Number(body.periodsPerDay) || 8));
    const workingDays = Number(body.workingDays) === 5 ? 5 : 6;
    const schoolStartTime = cleanStr(body.schoolStartTime, 10) || '08:00';
    const periodDurationMin = Math.min(90, Math.max(25, Number(body.periodDurationMin) || 40));
    const breaks = Array.isArray(body.breaks) ? body.breaks : [{ afterPeriod: 4, label: 'Lunch Break', durationMin: 30 }];
    db.prepare(
      `INSERT INTO timetable_settings (academic_year_id, periods_per_day, working_days, school_start_time, period_duration_min, breaks_json)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(academic_year_id) DO UPDATE SET
         periods_per_day = excluded.periods_per_day,
         working_days = excluded.working_days,
         school_start_time = excluded.school_start_time,
         period_duration_min = excluded.period_duration_min,
         breaks_json = excluded.breaks_json`
    ).run(year.id, periodsPerDay, workingDays, schoolStartTime, periodDurationMin, JSON.stringify(breaks));
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'UPDATE_TIMETABLE_SETTINGS',
      entityType: 'timetable',
    });
    res.json({ success: true });
  });

  router.put('/admin/timetable/requirements', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const periodsPerWeek = Math.min(12, Math.max(1, Number(body.periodsPerWeek) || 4));
    const preferredTeacherUserId = parseIntId(body.preferredTeacherUserId);
    if (!classId || !subjectId) {
      res.status(400).json({ error: 'Class and subject are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      `INSERT INTO class_subject_requirements (class_id, subject_id, academic_year_id, periods_per_week, preferred_teacher_user_id)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(class_id, subject_id, academic_year_id) DO UPDATE SET
         periods_per_week = excluded.periods_per_week,
         preferred_teacher_user_id = excluded.preferred_teacher_user_id`
    ).run(classId, subjectId, year.id, periodsPerWeek, preferredTeacherUserId);
    res.json({ success: true });
  });

  router.delete('/admin/timetable/requirements/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM class_subject_requirements WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.put('/admin/teacher-availability', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const teacherUserId = parseIntId(body.teacherUserId);
    const dayOfWeek = parseIntId(body.dayOfWeek);
    const periodNo = parseIntId(body.periodNo);
    const isAvailable = body.isAvailable ? 1 : 0;
    if (!teacherUserId || !dayOfWeek || dayOfWeek > 6 || !periodNo || periodNo > 10) {
      res.status(400).json({ error: 'Valid teacher, day (1-6), and period (1-10) required.' });
      return;
    }
    db.prepare(
      `INSERT INTO teacher_availability (teacher_user_id, day_of_week, period_no, is_available)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(teacher_user_id, day_of_week, period_no) DO UPDATE SET is_available = excluded.is_available`
    ).run(teacherUserId, dayOfWeek, periodNo, isAvailable);
    res.json({ success: true });
  });

  router.post('/admin/timetable/generate', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const year = getCurrentAcademicYear();
    const rawClassIds = Array.isArray(body.classIds) ? body.classIds.map(parseIntId).filter((x): x is number => x !== null) : [];
    let targetClassIds = rawClassIds;
    if (targetClassIds.length === 0) {
      const allCls = db.prepare('SELECT id FROM classes WHERE academic_year_id = ?').all(year.id) as { id: number }[];
      targetClassIds = allCls.map((c) => c.id);
    }
    const publishImmediately = Boolean(body.publishImmediately);
    const report = generateOptimizedTimetable({
      academicYearId: year.id,
      classIds: targetClassIds,
      publishImmediately,
    });
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'GENERATE_TIMETABLE',
      entityType: 'timetable',
      details: `Placed ${report.placedPeriods}/${report.requestedPeriods} periods across ${targetClassIds.length} class(es).`,
    });
    res.json(report);
  });

  router.get('/admin/timetable/validate', requireAuth('admin'), (_req, res) => {
    const year = getCurrentAcademicYear();
    res.json({ conflicts: validateTimetableConflicts(year.id) });
  });

  router.get('/admin/timetable', requireAuth('admin'), (req, res) => {
    const classId = parseIntId(req.query.classId);
    const rows = classId
      ? db
          .prepare(
            `SELECT te.*, s.name as subjectName, u.full_name as teacherName
             FROM timetable_entries te
             JOIN subjects s ON s.id = te.subject_id
             LEFT JOIN users u ON u.id = te.teacher_user_id
             WHERE te.class_id = ?
             ORDER BY te.day_of_week ASC, te.period_no ASC`
          )
          .all(classId)
      : [];
    const year = getCurrentAcademicYear();
    const conflicts = validateTimetableConflicts(year.id);
    res.json({ entries: rows, conflicts });
  });

  router.put('/admin/timetable', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const dayOfWeek = parseIntId(body.dayOfWeek);
    const periodNo = parseIntId(body.periodNo);
    const subjectId = parseIntId(body.subjectId);
    const teacherUserId = parseIntId(body.teacherUserId);
    const startTime = cleanStr(body.startTime, 20);
    const endTime = cleanStr(body.endTime, 20);
    const room = cleanStr(body.room, 60);
    if (!classId || !dayOfWeek || dayOfWeek > 6 || !periodNo || periodNo > 10 || !subjectId || !startTime || !endTime) {
      res.status(400).json({ error: 'Class, day (1-6), period (1-10), subject, start time, and end time are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      `INSERT INTO timetable_entries
       (class_id, academic_year_id, day_of_week, period_no, start_time, end_time, subject_id, teacher_user_id, room, is_published, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'))
       ON CONFLICT(class_id, academic_year_id, day_of_week, period_no) DO UPDATE SET
         start_time = excluded.start_time,
         end_time = excluded.end_time,
         subject_id = excluded.subject_id,
         teacher_user_id = excluded.teacher_user_id,
         room = excluded.room,
         updated_at = datetime('now')`
    ).run(classId, year.id, dayOfWeek, periodNo, startTime, endTime, subjectId, teacherUserId, room);
    const conflicts = validateTimetableConflicts(year.id);
    res.json({ success: true, conflicts });
  });

  router.post('/admin/timetable/publish', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    if (!classId) {
      res.status(400).json({ error: 'Class is required.' });
      return;
    }
    db.prepare("UPDATE timetable_entries SET is_published = 1, updated_at = datetime('now') WHERE class_id = ?").run(classId);
    const cls = db.prepare('SELECT name, section FROM classes WHERE id = ?').get(classId) as
      | { name: string; section: string }
      | undefined;
    const students = db.prepare('SELECT user_id FROM student_profiles WHERE class_id = ?').all(classId) as { user_id: number }[];
    const notifiedParents = new Set<number>();
    for (const s of students) {
      createNotification({
        userId: s.user_id,
        type: 'timetable',
        title: 'Timetable Published',
        message: `Updated timetable published for ${cls?.name || ''} ${cls?.section || ''}.`,
        linkPath: '/portal/student',
      });
      for (const pid of getLinkedParentIdsForStudent(s.user_id)) {
        if (!notifiedParents.has(pid)) {
          notifiedParents.add(pid);
          createNotification({
            userId: pid,
            type: 'timetable',
            title: 'Class Timetable Updated',
            message: `Updated timetable published for ${cls?.name || ''} ${cls?.section || ''}.`,
            linkPath: '/portal/parent',
          });
        }
      }
    }
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'PUBLISH_TIMETABLE',
      entityType: 'class',
      entityId: classId,
    });
    res.json({ success: true });
  });

  // Exams & Results Publishing
  router.get('/admin/exams', requireAuth('admin'), (_req, res) => {
    const exams = db
      .prepare(
        `SELECT e.*, ay.name as academicYear
         FROM examinations e JOIN academic_years ay ON ay.id = e.academic_year_id
         ORDER BY e.start_date DESC`
      )
      .all();
    const schedules = db
      .prepare(
        `SELECT es.*, c.name as className, c.section, s.name as subjectName
         FROM exam_schedules es
         JOIN classes c ON c.id = es.class_id
         JOIN subjects s ON s.id = es.subject_id
         ORDER BY es.exam_date ASC`
      )
      .all();
    res.json({ exams, schedules });
  });

  router.post('/admin/exams', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = cleanStr(body.name, 120);
    const startDate = cleanStr(body.startDate, 20);
    const endDate = cleanStr(body.endDate, 20);
    if (!name || !startDate || !endDate) {
      res.status(400).json({ error: 'Examination name, start date, and end date are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        'INSERT INTO examinations (name, academic_year_id, start_date, end_date, results_published, created_by_user_id) VALUES (?, ?, ?, ?, 0, ?)'
      )
      .run(name, year.id, startDate, endDate, req.user!.userId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/admin/exams/:id/schedule', requireAuth('admin'), (req, res) => {
    const examId = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const examDate = cleanStr(body.examDate, 20);
    const startTime = cleanStr(body.startTime, 20) || '09:00';
    const endTime = cleanStr(body.endTime, 20) || '12:00';
    const maxMarks = Number(body.maxMarks) > 0 ? Number(body.maxMarks) : 100;
    const room = cleanStr(body.room, 60);
    if (!examId || !classId || !subjectId || !examDate) {
      res.status(400).json({ error: 'Exam, class, subject, and exam date are required.' });
      return;
    }
    db.prepare(
      `INSERT INTO exam_schedules (exam_id, class_id, subject_id, exam_date, start_time, end_time, max_marks, room)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(exam_id, class_id, subject_id) DO UPDATE SET
         exam_date = excluded.exam_date, start_time = excluded.start_time, end_time = excluded.end_time,
         max_marks = excluded.max_marks, room = excluded.room`
    ).run(examId, classId, subjectId, examDate, startTime, endTime, maxMarks, room);
    res.status(201).json({ success: true });
  });

  router.patch('/admin/exams/:id/publish', requireAuth('admin'), (req: AuthedRequest, res) => {
    const examId = parseIntId(req.params.id);
    const publish = Boolean((req.body as Record<string, unknown>).publish);
    if (!examId) {
      res.status(400).json({ error: 'Invalid exam id.' });
      return;
    }
    const exam = db.prepare('SELECT id, name FROM examinations WHERE id = ?').get(examId) as
      | { id: number; name: string }
      | undefined;
    if (!exam) {
      res.status(404).json({ error: 'Examination not found.' });
      return;
    }
    db.prepare('UPDATE examinations SET results_published = ? WHERE id = ?').run(publish ? 1 : 0, examId);
    if (publish) {
      const studentRows = db
        .prepare('SELECT DISTINCT student_user_id FROM exam_marks WHERE exam_id = ?')
        .all(examId) as { student_user_id: number }[];
      const notifiedParents = new Set<number>();
      for (const s of studentRows) {
        createNotification({
          userId: s.student_user_id,
          type: 'result',
          title: `Result Published: ${exam.name}`,
          message: `Your examination marks and report card for ${exam.name} are now available.`,
          linkPath: '/portal/student',
        });
        for (const pid of getLinkedParentIdsForStudent(s.student_user_id)) {
          if (!notifiedParents.has(pid)) {
            notifiedParents.add(pid);
            createNotification({
              userId: pid,
              type: 'result',
              title: `Result Published: ${exam.name}`,
              message: `Examination results for ${exam.name} are now visible in your Parent Portal.`,
              linkPath: '/portal/parent',
            });
          }
        }
      }
    }
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: publish ? 'PUBLISH_RESULTS' : 'UNPUBLISH_RESULTS',
      entityType: 'examination',
      entityId: examId,
      details: exam.name,
    });
    res.json({ success: true, resultsPublished: publish });
  });

  // Attendance Monitor
  router.get('/admin/attendance', requireAuth('admin'), (req, res) => {
    const classId = parseIntId(req.query.classId);
    const date = cleanStr(req.query.date, 20) || new Date().toISOString().slice(0, 10);
    const rows = classId
      ? db
          .prepare(
            `SELECT u.id as studentUserId, u.full_name as fullName, sp.admission_no as admissionNo, sp.roll_no as rollNo,
                    ar.status, ar.remarks, marker.full_name as markedByName
             FROM users u
             JOIN student_profiles sp ON sp.user_id = u.id
             LEFT JOIN attendance_records ar ON ar.student_user_id = u.id AND ar.date = ?
             LEFT JOIN users marker ON marker.id = ar.marked_by_user_id
             WHERE sp.class_id = ? AND u.is_active = 1
             ORDER BY sp.roll_no ASC`
          )
          .all(date, classId)
      : [];
    res.json({ date, rows });
  });

  // Leave Requests (Student & Staff)
  router.get('/admin/leave-requests', requireAuth('admin'), (_req, res) => {
    const requests = db
      .prepare(
        `SELECT lr.*, su.full_name as studentName, sp.admission_no as admissionNo,
                c.name as className, c.section, pu.full_name as parentName
         FROM student_leave_requests lr
         JOIN users su ON su.id = lr.student_user_id
         JOIN student_profiles sp ON sp.user_id = su.id
         JOIN classes c ON c.id = sp.class_id
         JOIN users pu ON pu.id = lr.parent_user_id
         ORDER BY lr.id DESC`
      )
      .all();
    const staffRequests = db
      .prepare(
        `SELECT slr.*, u.full_name as teacherName, tp.employee_code as employeeCode
         FROM staff_leave_requests slr
         JOIN users u ON u.id = slr.teacher_user_id
         LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
         ORDER BY slr.id DESC`
      )
      .all();
    res.json({ requests, staffRequests });
  });

  router.patch('/admin/leave-requests/:id', requireAuth('admin'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'approved' || body.status === 'rejected' ? body.status : null;
    const reviewNote = cleanStr(body.reviewNote, 300);
    if (!id || !status) {
      res.status(400).json({ error: 'Valid leave id and status (approved/rejected) required.' });
      return;
    }
    const lr = db.prepare('SELECT * FROM student_leave_requests WHERE id = ?').get(id) as
      | { id: number; student_user_id: number; parent_user_id: number; start_date: string }
      | undefined;
    if (!lr) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    db.prepare('UPDATE student_leave_requests SET status = ?, reviewed_by_user_id = ?, review_note = ? WHERE id = ?').run(
      status,
      req.user!.userId,
      reviewNote,
      id
    );
    createNotification({
      userId: lr.parent_user_id,
      type: 'leave',
      title: `Leave Request ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Leave request from ${lr.start_date} was ${status}.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
      linkPath: '/portal/parent',
    });
    res.json({ success: true });
  });

  router.patch('/admin/staff-leaves/:id', requireAuth('admin'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'approved' || body.status === 'rejected' ? body.status : null;
    const reviewNote = cleanStr(body.reviewNote, 300);
    if (!id || !status) {
      res.status(400).json({ error: 'Valid staff leave id and decision required.' });
      return;
    }
    const row = db.prepare('SELECT * FROM staff_leave_requests WHERE id = ?').get(id) as
      | { id: number; teacher_user_id: number; start_date: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Staff leave request not found.' });
      return;
    }
    db.prepare('UPDATE staff_leave_requests SET status = ?, reviewed_by_user_id = ?, review_note = ? WHERE id = ?').run(
      status,
      req.user!.userId,
      reviewNote,
      id
    );
    createNotification({
      userId: row.teacher_user_id,
      type: 'leave',
      title: `Staff Leave ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your leave request from ${row.start_date} was ${status}.${reviewNote ? ` ${reviewNote}` : ''}`,
      linkPath: '/portal/teacher',
    });
    res.json({ success: true });
  });

  // Portal Notices & Calendar
  router.post('/admin/notices', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanStr(body.title, 180);
    const category = cleanStr(body.category, 40) || 'General';
    const audience = ['all', 'teachers', 'students', 'parents', 'class'].includes(String(body.audience))
      ? String(body.audience)
      : 'all';
    const targetClassId = audience === 'class' ? parseIntId(body.targetClassId) : null;
    const noticeBody = cleanMultiline(body.body, 2500);
    const attachmentFileId = cleanStr(body.attachmentFileId, 80) || null;
    if (title.length < 3 || noticeBody.length < 5) {
      res.status(400).json({ error: 'Notice title and body are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO notices (title, category, audience, target_class_id, body, attachment_file_id, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(title, category, audience, targetClassId, noticeBody, attachmentFileId, req.user!.userId);

    let recipients: { id: number; role: string }[] = [];
    if (audience === 'all') {
      recipients = db.prepare("SELECT id, role FROM users WHERE is_active = 1 AND role != 'admin'").all() as { id: number; role: string }[];
    } else if (audience === 'teachers' || audience === 'students' || audience === 'parents') {
      const role = audience.slice(0, -1);
      recipients = db.prepare('SELECT id, role FROM users WHERE is_active = 1 AND role = ?').all(role) as { id: number; role: string }[];
    } else if (audience === 'class' && targetClassId) {
      recipients = db
        .prepare(
          `SELECT u.id, u.role FROM users u
           JOIN student_profiles sp ON sp.user_id = u.id WHERE sp.class_id = ? AND u.is_active = 1
           UNION
           SELECT u.id, u.role FROM users u
           JOIN parent_student_links psl ON psl.parent_user_id = u.id
           JOIN student_profiles sp ON sp.user_id = psl.student_user_id
           WHERE sp.class_id = ? AND u.is_active = 1`
        )
        .all(targetClassId, targetClassId) as { id: number; role: string }[];
    }
    for (const r of recipients) {
      createNotification({
        userId: r.id,
        type: 'notice',
        title: `New Notice: ${title}`,
        message: noticeBody.slice(0, 120),
        linkPath: `/portal/${r.role}`,
      });
    }
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/admin/notices/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM notices WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.post('/admin/calendar', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanStr(body.title, 160);
    const eventDate = cleanStr(body.eventDate, 20);
    const endDate = cleanStr(body.endDate, 20);
    const category = ['Holiday', 'Examination', 'School Event', 'PTM', 'Academic'].includes(String(body.category))
      ? String(body.category)
      : 'Academic';
    const description = cleanStr(body.description, 400);
    if (!title || !eventDate) {
      res.status(400).json({ error: 'Event title and date are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        'INSERT INTO calendar_events (title, event_date, end_date, category, description, academic_year_id, created_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(title, eventDate, endDate, category, description, year.id, req.user!.userId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/admin/calendar/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM calendar_events WHERE id = ?').run(id);
    res.json({ success: true });
  });

  // Materials & PTM Slots
  router.get('/admin/materials', requireAuth('admin'), (_req, res) => {
    const materials = db
      .prepare(
        `SELECT sm.*, s.name as subjectName, c.name as className, c.section, u.full_name as uploadedByName,
                uf.original_name as fileName
         FROM study_materials sm
         JOIN subjects s ON s.id = sm.subject_id
         LEFT JOIN classes c ON c.id = sm.class_id
         JOIN users u ON u.id = sm.uploaded_by_user_id
         LEFT JOIN uploaded_files uf ON uf.id = sm.file_id
         ORDER BY sm.id DESC`
      )
      .all();
    res.json({ materials });
  });

  router.post('/admin/materials', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const title = cleanStr(body.title, 160);
    const chapter = cleanStr(body.chapter, 100);
    const resourceType = ['Notes', 'Worksheet', 'Practice Questions', 'Reference Document', 'Revision Resource'].includes(
      String(body.resourceType)
    )
      ? String(body.resourceType)
      : 'Reference Document';
    const description = cleanStr(body.description, 600);
    const fileId = cleanStr(body.fileId, 80) || null;
    if (!subjectId || !title) {
      res.status(400).json({ error: 'Subject and material title are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        `INSERT INTO study_materials
         (class_id, subject_id, academic_year_id, uploaded_by_user_id, title, chapter, resource_type, description, file_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(classId, subjectId, year.id, req.user!.userId, title, chapter, resourceType, description, fileId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/admin/materials/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM study_materials WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.get('/admin/ptm-slots', requireAuth('admin'), (_req, res) => {
    const slots = db
      .prepare(
        `SELECT ps.*, u.full_name as teacherName, c.name as className, c.section
         FROM ptm_slots ps
         JOIN users u ON u.id = ps.teacher_user_id
         JOIN classes c ON c.id = ps.class_id
         ORDER BY ps.meeting_date DESC, ps.start_time ASC`
      )
      .all();
    res.json({ slots });
  });

  router.post('/admin/ptm-slots', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const teacherUserId = parseIntId(body.teacherUserId);
    const classId = parseIntId(body.classId);
    const meetingDate = cleanStr(body.meetingDate, 20);
    const startTime = cleanStr(body.startTime, 20);
    const endTime = cleanStr(body.endTime, 20);
    const location = cleanStr(body.location, 100) || 'School Campus';
    if (!teacherUserId || !classId || !meetingDate || !startTime || !endTime) {
      res.status(400).json({ error: 'Teacher, class, date, start time, and end time are required.' });
      return;
    }
    const info = db
      .prepare(
        'INSERT INTO ptm_slots (teacher_user_id, class_id, meeting_date, start_time, end_time, location, created_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(teacherUserId, classId, meetingDate, startTime, endTime, location, req.user!.userId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // Fees & Fee Structures
  router.get('/admin/fee-structures', requireAuth('admin'), (_req, res) => {
    const year = getCurrentAcademicYear();
    const structures = db
      .prepare(
        `SELECT fs.*, c.name as className, c.section
         FROM fee_structures fs JOIN classes c ON c.id = fs.class_id
         WHERE fs.academic_year_id = ? ORDER BY c.id ASC`
      )
      .all(year.id);
    const accounts = db
      .prepare(
        `SELECT fa.id, fa.student_user_id as studentUserId, fa.annual_fee_amount as annualFeeAmount,
                fa.due_date as dueDate, fa.notes, u.full_name as studentName, sp.admission_no as admissionNo,
                c.name as className, c.section,
                COALESCE((SELECT SUM(fp.amount_paid) FROM fee_payments fp WHERE fp.fee_account_id = fa.id), 0) as paidAmount
         FROM fee_accounts fa
         JOIN users u ON u.id = fa.student_user_id
         JOIN student_profiles sp ON sp.user_id = u.id
         JOIN classes c ON c.id = sp.class_id
         WHERE fa.academic_year_id = ?
         ORDER BY u.full_name ASC`
      )
      .all(year.id);
    res.json({ structures, accounts });
  });

  router.post('/admin/fee-structures', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const tuitionAnnual = Number(body.tuitionAnnual) || 0;
    const activityFee = Number(body.activityFee) || 0;
    const examFee = Number(body.examFee) || 0;
    const admissionFee = Number(body.admissionFee) || 0;
    const notes = cleanStr(body.notes, 300);
    if (!classId) {
      res.status(400).json({ error: 'Class is required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      `INSERT INTO fee_structures (class_id, academic_year_id, tuition_annual, activity_fee, exam_fee, admission_fee, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(class_id, academic_year_id) DO UPDATE SET
         tuition_annual = excluded.tuition_annual,
         activity_fee = excluded.activity_fee,
         exam_fee = excluded.exam_fee,
         admission_fee = excluded.admission_fee,
         notes = excluded.notes`
    ).run(classId, year.id, tuitionAnnual, activityFee, examFee, admissionFee, notes);
    res.status(201).json({ success: true });
  });

  router.post('/admin/fee-accounts', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const studentUserId = parseIntId(body.studentUserId);
    const annualFeeAmount = Number(body.annualFeeAmount);
    const dueDate = cleanStr(body.dueDate, 20);
    const notes = cleanStr(body.notes, 300);
    if (!studentUserId || !Number.isFinite(annualFeeAmount) || annualFeeAmount < 0 || !dueDate) {
      res.status(400).json({ error: 'Student, annual fee amount, and due date are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      `INSERT INTO fee_accounts (student_user_id, academic_year_id, annual_fee_amount, due_date, notes, updated_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_user_id, academic_year_id) DO UPDATE SET
         annual_fee_amount = excluded.annual_fee_amount,
         due_date = excluded.due_date,
         notes = excluded.notes,
         updated_by_user_id = excluded.updated_by_user_id`
    ).run(studentUserId, year.id, annualFeeAmount, dueDate, notes, req.user!.userId);

    for (const pid of getLinkedParentIdsForStudent(studentUserId)) {
      createNotification({
        userId: pid,
        type: 'fees',
        title: 'Fee Schedule Updated',
        message: `Annual fee account updated (Due: ${dueDate}).`,
        linkPath: '/portal/parent',
      });
    }
    res.json({ success: true });
  });

  router.post('/admin/fee-payments', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const studentUserId = parseIntId(body.studentUserId);
    const amountPaid = Number(body.amountPaid);
    const paymentMode = cleanStr(body.paymentMode, 40) || 'School Office Receipt';
    const receiptNo = cleanStr(body.receiptNo, 60) || `VVPS-REC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const paidOn = cleanStr(body.paidOn, 20) || new Date().toISOString().slice(0, 10);
    if (!studentUserId || !Number.isFinite(amountPaid) || amountPaid <= 0) {
      res.status(400).json({ error: 'Valid student and positive payment amount required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const acc = db
      .prepare('SELECT id FROM fee_accounts WHERE student_user_id = ? AND academic_year_id = ?')
      .get(studentUserId, year.id) as { id: number } | undefined;
    if (!acc) {
      res.status(400).json({ error: 'Configure the student fee account first.' });
      return;
    }
    db.prepare(
      'INSERT INTO fee_payments (fee_account_id, amount_paid, payment_mode, receipt_no, paid_on, recorded_by_user_id) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(acc.id, amountPaid, paymentMode, receiptNo, paidOn, req.user!.userId);
    for (const pid of getLinkedParentIdsForStudent(studentUserId)) {
      createNotification({
        userId: pid,
        type: 'fees',
        title: `Fee Receipt Recorded (${receiptNo})`,
        message: `Payment of ₹${amountPaid.toLocaleString('en-IN')} recorded on ${paidOn}.`,
        linkPath: '/portal/parent',
      });
    }
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'RECORD_FEE_PAYMENT',
      entityType: 'fee',
      entityId: receiptNo,
      details: `Amount ${amountPaid} for student #${studentUserId}`,
    });
    res.status(201).json({ success: true, receiptNo });
  });

  // Admission Applications Management
  router.get('/admin/admissions', requireAuth('admin'), (_req, res) => {
    const applications = db
      .prepare('SELECT * FROM admission_applications ORDER BY id DESC')
      .all();
    res.json({ applications });
  });

  router.patch('/admin/admissions/:id', requireAuth('admin'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const status = ['pending', 'contacted', 'interaction_scheduled', 'admitted', 'archived'].includes(String(body.status))
      ? String(body.status)
      : null;
    const officeNotes = cleanStr(body.officeNotes, 500);
    if (!id || !status) {
      res.status(400).json({ error: 'Valid application id and status required.' });
      return;
    }
    db.prepare(
      "UPDATE admission_applications SET status = ?, office_notes = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(status, officeNotes, id);
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'UPDATE_ADMISSION_STATUS',
      entityType: 'admission',
      entityId: id,
      details: status,
    });
    res.json({ success: true });
  });

  // Transport Management
  router.get('/admin/transport', requireAuth('admin'), (_req, res) => {
    const routes = db.prepare('SELECT * FROM transport_routes ORDER BY route_code ASC').all();
    const assignments = db
      .prepare(
        `SELECT ta.*, u.full_name as studentName, sp.admission_no as admissionNo,
                c.name as className, c.section, tr.route_code as routeCode, tr.route_name as routeName
         FROM transport_assignments ta
         JOIN users u ON u.id = ta.student_user_id
         JOIN student_profiles sp ON sp.user_id = u.id
         JOIN classes c ON c.id = sp.class_id
         JOIN transport_routes tr ON tr.id = ta.route_id
         ORDER BY tr.route_code ASC, u.full_name ASC`
      )
      .all();
    res.json({ routes, assignments });
  });

  router.post('/admin/transport/routes', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const routeCode = cleanStr(body.routeCode, 20);
    const routeName = cleanStr(body.routeName, 120);
    const vehicleNo = cleanStr(body.vehicleNo, 40);
    const driverName = cleanStr(body.driverName, 100);
    const driverPhone = cleanStr(body.driverPhone, 24);
    const attendantName = cleanStr(body.attendantName, 100);
    const stopsSummary = cleanStr(body.stopsSummary, 400);
    const departureTime = cleanStr(body.departureTime, 20) || '07:10';
    const monthlyFee = Number(body.monthlyFee) || 0;
    if (!routeCode || !routeName || !vehicleNo || !driverName || !stopsSummary) {
      res.status(400).json({ error: 'Route code, name, vehicle number, driver, and stops are required.' });
      return;
    }
    try {
      const info = db
        .prepare(
          'INSERT INTO transport_routes (route_code, route_name, vehicle_no, driver_name, driver_phone, attendant_name, stops_summary, departure_time, monthly_fee) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(routeCode, routeName, vehicleNo, driverName, driverPhone, attendantName, stopsSummary, departureTime, monthlyFee);
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Route code already exists.' });
    }
  });

  router.delete('/admin/transport/routes/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM transport_routes WHERE id = ?').run(id);
    res.json({ success: true });
  });

  router.post('/admin/transport/assign', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const studentUserId = parseIntId(body.studentUserId);
    const routeId = parseIntId(body.routeId);
    const pickupStop = cleanStr(body.pickupStop, 120);
    if (!studentUserId || !routeId || !pickupStop) {
      res.status(400).json({ error: 'Student, route, and pickup stop are required.' });
      return;
    }
    db.prepare(
      `INSERT INTO transport_assignments (student_user_id, route_id, pickup_stop, status)
       VALUES (?, ?, ?, 'active')
       ON CONFLICT(student_user_id) DO UPDATE SET route_id = excluded.route_id, pickup_stop = excluded.pickup_stop, status = 'active'`
    ).run(studentUserId, routeId, pickupStop);
    res.status(201).json({ success: true });
  });

  // Library Management
  router.get('/admin/library', requireAuth('admin'), (_req, res) => {
    const books = db.prepare('SELECT * FROM library_books ORDER BY title ASC').all();
    const issues = db
      .prepare(
        `SELECT li.*, lb.title as bookTitle, lb.isbn, u.full_name as borrowerName, u.role as borrowerRole
         FROM library_issues li
         JOIN library_books lb ON lb.id = li.book_id
         JOIN users u ON u.id = li.borrower_user_id
         ORDER BY li.id DESC`
      )
      .all();
    res.json({ books, issues });
  });

  router.post('/admin/library/books', requireAuth('admin'), (req, res) => {
    const body = req.body as Record<string, unknown>;
    const isbn = cleanStr(body.isbn, 40);
    const title = cleanStr(body.title, 180);
    const author = cleanStr(body.author, 120);
    const category = cleanStr(body.category, 60) || 'General';
    const shelfCode = cleanStr(body.shelfCode, 20) || 'A-01';
    const totalCopies = Math.max(1, Number(body.totalCopies) || 1);
    if (!isbn || !title || !author) {
      res.status(400).json({ error: 'ISBN, book title, and author are required.' });
      return;
    }
    const info = db
      .prepare(
        'INSERT INTO library_books (isbn, title, author, category, shelf_code, total_copies, available_copies) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(isbn, title, author, category, shelfCode, totalCopies, totalCopies);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/admin/library/issue', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const bookId = parseIntId(body.bookId);
    const borrowerUserId = parseIntId(body.borrowerUserId);
    const dueDate = cleanStr(body.dueDate, 20);
    if (!bookId || !borrowerUserId || !dueDate) {
      res.status(400).json({ error: 'Book, borrower, and due date are required.' });
      return;
    }
    const book = db.prepare('SELECT available_copies FROM library_books WHERE id = ?').get(bookId) as
      | { available_copies: number }
      | undefined;
    if (!book || book.available_copies < 1) {
      res.status(400).json({ error: 'No copies currently available for issue.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ?').run(bookId);
      const info = db
        .prepare(
          "INSERT INTO library_issues (book_id, borrower_user_id, issued_on, due_date, status, issued_by_user_id) VALUES (?, ?, ?, ?, 'issued', ?)"
        )
        .run(bookId, borrowerUserId, today, dueDate, req.user!.userId);
      db.exec('COMMIT');
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch (e) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: (e as Error).message });
    }
  });

  router.patch('/admin/library/issues/:id/return', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid issue id.' });
      return;
    }
    const issue = db.prepare("SELECT book_id, status FROM library_issues WHERE id = ?").get(id) as
      | { book_id: number; status: string }
      | undefined;
    if (!issue || issue.status === 'returned') {
      res.status(400).json({ error: 'Book issue already returned or not found.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    db.exec('BEGIN');
    try {
      db.prepare("UPDATE library_issues SET status = 'returned', returned_on = ? WHERE id = ?").run(today, id);
      db.prepare('UPDATE library_books SET available_copies = available_copies + 1 WHERE id = ?').run(issue.book_id);
      db.exec('COMMIT');
      res.json({ success: true });
    } catch (e) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: (e as Error).message });
    }
  });

  // Homework Oversight, Reports, Permissions, Settings, Audit Logs, Careers
  router.get('/admin/homework', requireAuth('admin'), (_req, res) => {
    const homework = db
      .prepare(
        `SELECT h.*, c.name as className, c.section, s.name as subjectName, u.full_name as teacherName,
                (SELECT COUNT(*) FROM student_submissions ss WHERE ss.homework_id = h.id) as submissionCount
         FROM homework h
         JOIN classes c ON c.id = h.class_id
         JOIN subjects s ON s.id = h.subject_id
         JOIN users u ON u.id = h.teacher_user_id
         ORDER BY h.id DESC LIMIT 80`
      )
      .all();
    res.json({ homework });
  });

  router.get('/admin/reports/summary', requireAuth('admin'), (_req, res) => {
    const year = getCurrentAcademicYear();
    const classAttendance = db
      .prepare(
        `SELECT c.id, c.name || ' ' || c.section as className,
                COUNT(ar.id) as totalMarked,
                SUM(CASE WHEN ar.status IN ('present','late') THEN 1 ELSE 0 END) as presentCount
         FROM classes c
         LEFT JOIN attendance_records ar ON ar.class_id = c.id AND ar.academic_year_id = ?
         WHERE c.academic_year_id = ?
         GROUP BY c.id ORDER BY c.id ASC`
      )
      .all(year.id, year.id);
    const examAverages = db
      .prepare(
        `SELECT e.id, e.name as examName, COUNT(em.id) as entriesCount,
                ROUND(AVG((em.marks_obtained * 100.0) / NULLIF(em.max_marks, 0)), 1) as avgPercentage
         FROM examinations e
         LEFT JOIN exam_marks em ON em.exam_id = e.id
         WHERE e.academic_year_id = ?
         GROUP BY e.id ORDER BY e.start_date DESC`
      )
      .all(year.id);
    const feeReport = db
      .prepare(
        `SELECT c.name || ' ' || c.section as className,
                COUNT(fa.id) as accountsCount,
                COALESCE(SUM(fa.annual_fee_amount), 0) as billed,
                COALESCE(SUM((SELECT COALESCE(SUM(fp.amount_paid), 0) FROM fee_payments fp WHERE fp.fee_account_id = fa.id)), 0) as collected
         FROM classes c
         LEFT JOIN student_profiles sp ON sp.class_id = c.id
         LEFT JOIN fee_accounts fa ON fa.student_user_id = sp.user_id AND fa.academic_year_id = ?
         WHERE c.academic_year_id = ?
         GROUP BY c.id ORDER BY c.id ASC`
      )
      .all(year.id, year.id);
    res.json({ classAttendance, examAverages, feeReport });
  });

  router.get('/admin/permissions', requireAuth('admin'), (_req, res) => {
    const permissions = db.prepare('SELECT role, permission_key as permissionKey, is_allowed as isAllowed FROM role_permissions ORDER BY role, permission_key').all();
    res.json({ permissions });
  });

  router.put('/admin/permissions', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const role = cleanStr(body.role, 20);
    const permissionKey = cleanStr(body.permissionKey, 80);
    const isAllowed = body.isAllowed ? 1 : 0;
    if (!['admin', 'teacher', 'student', 'parent'].includes(role) || !permissionKey) {
      res.status(400).json({ error: 'Valid role and permission key required.' });
      return;
    }
    db.prepare(
      `INSERT INTO role_permissions (role, permission_key, is_allowed, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(role, permission_key) DO UPDATE SET is_allowed = excluded.is_allowed, updated_at = datetime('now')`
    ).run(role, permissionKey, isAllowed);
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'UPDATE_ROLE_PERMISSION',
      entityType: 'permission',
      entityId: `${role}:${permissionKey}`,
      details: isAllowed ? 'Allowed' : 'Restricted',
    });
    res.json({ success: true });
  });

  router.get('/admin/settings', requireAuth('admin'), (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM system_settings').all() as { key: string; value: string }[];
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
  });

  router.put('/admin/settings', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const updates = body.settings && typeof body.settings === 'object' ? (body.settings as Record<string, unknown>) : {};
    const stmt = db.prepare(
      `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    );
    for (const [k, v] of Object.entries(updates)) {
      const cleanK = cleanStr(k, 80);
      const cleanV = cleanStr(String(v ?? ''), 300);
      if (cleanK) stmt.run(cleanK, cleanV);
    }
    logAudit({
      actorUserId: req.user!.userId,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'UPDATE_SYSTEM_SETTINGS',
      entityType: 'settings',
    });
    res.json({ success: true });
  });

  router.get('/admin/audit-logs', requireAuth('admin'), (_req, res) => {
    const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
    res.json({ logs });
  });

  router.get('/admin/careers-applications', requireAuth('admin'), (_req, res) => {
    const applications = db.prepare('SELECT * FROM job_applications ORDER BY id DESC').all();
    res.json({ applications });
  });

  router.patch('/admin/careers-applications/:id', requireAuth('admin'), (req, res) => {
    const id = parseIntId(req.params.id);
    const status = ['received', 'shortlisted', 'interview_scheduled', 'closed'].includes(String((req.body as Record<string, unknown>).status))
      ? String((req.body as Record<string, unknown>).status)
      : null;
    if (!id || !status) {
      res.status(400).json({ error: 'Valid application id and status required.' });
      return;
    }
    db.prepare('UPDATE job_applications SET status = ? WHERE id = ?').run(status, id);
    res.json({ success: true });
  });

  router.get('/admin/messages', requireAuth('admin'), (_req, res) => {
    const messages = db
      .prepare(
        `SELECT pm.*, su.full_name as senderName, su.role as senderRole,
                ru.full_name as recipientName, stu.full_name as studentName
         FROM portal_messages pm
         JOIN users su ON su.id = pm.sender_user_id
         JOIN users ru ON ru.id = pm.recipient_user_id
         LEFT JOIN users stu ON stu.id = pm.student_user_id
         ORDER BY pm.id DESC LIMIT 100`
      )
      .all();
    res.json({ messages });
  });

  router.post('/admin/messages', requireAuth('admin'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const recipientUserId = parseIntId(body.recipientUserId);
    const studentUserId = parseIntId(body.studentUserId);
    const subject = cleanStr(body.subject, 140);
    const messageBody = cleanMultiline(body.body, 1500);
    if (!recipientUserId || !subject || !messageBody) {
      res.status(400).json({ error: 'Recipient, subject, and message are required.' });
      return;
    }
    db.prepare(
      'INSERT INTO portal_messages (sender_user_id, recipient_user_id, student_user_id, subject, body) VALUES (?, ?, ?, ?, ?)'
    ).run(req.user!.userId, recipientUserId, studentUserId, subject, messageBody);
    createNotification({
      userId: recipientUserId,
      type: 'message',
      title: `School Office Message: ${subject}`,
      message: messageBody.slice(0, 120),
      linkPath: '/portal/parent',
    });
    res.status(201).json({ success: true });
  });

  // ===========================================================================
  // 5. TEACHER PORTAL ROUTES
  // ===========================================================================
  router.get('/teacher/dashboard', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const teacherId = req.user!.userId;
    const assignments = db
      .prepare(
        `SELECT ta.id, ta.class_id as classId, ta.subject_id as subjectId,
                c.name as className, c.section, s.name as subjectName, s.code as subjectCode
         FROM teacher_assignments ta
         JOIN classes c ON c.id = ta.class_id
         JOIN subjects s ON s.id = ta.subject_id
         WHERE ta.teacher_user_id = ?`
      )
      .all(teacherId);
    const classTeacherOf = db
      .prepare('SELECT id as classId, name as className, section FROM classes WHERE class_teacher_user_id = ?')
      .all(teacherId);
    const pendingSubmissions = db
      .prepare(
        `SELECT COUNT(*) as c FROM student_submissions ss
         JOIN homework h ON h.id = ss.homework_id
         WHERE h.teacher_user_id = ? AND ss.status IN ('submitted','late')`
      )
      .get(teacherId) as { c: number };
    const pendingLeaves = db
      .prepare(
        `SELECT COUNT(*) as c FROM student_leave_requests lr
         JOIN student_profiles sp ON sp.user_id = lr.student_user_id
         WHERE lr.status = 'pending' AND sp.class_id IN (
           SELECT class_id FROM teacher_assignments WHERE teacher_user_id = ?
           UNION SELECT id FROM classes WHERE class_teacher_user_id = ?
         )`
      )
      .get(teacherId, teacherId) as { c: number };
    const todayDow = new Date().getDay();
    const todaySchedule =
      todayDow >= 1 && todayDow <= 6
        ? db
            .prepare(
              `SELECT te.*, c.name as className, c.section, s.name as subjectName
               FROM timetable_entries te
               JOIN classes c ON c.id = te.class_id
               JOIN subjects s ON s.id = te.subject_id
               WHERE te.teacher_user_id = ? AND te.day_of_week = ? AND te.is_published = 1
               ORDER BY te.period_no ASC`
            )
            .all(teacherId, todayDow)
        : [];
    res.json({
      assignments,
      classTeacherOf,
      pendingSubmissionsCount: pendingSubmissions.c,
      pendingLeavesCount: pendingLeaves.c,
      todaySchedule,
    });
  });

  router.get('/teacher/students', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const classId = parseIntId(req.query.classId);
    if (!classId || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'You are only authorised to view students in your assigned classes.' });
      return;
    }
    const students = db
      .prepare(
        `SELECT u.id as userId, u.full_name as fullName, sp.admission_no as admissionNo,
                sp.roll_no as rollNo, sp.class_id as classId, sp.dob, sp.guardian_name as guardianName, sp.guardian_phone as guardianPhone
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         WHERE sp.class_id = ? AND u.is_active = 1
         ORDER BY sp.roll_no ASC`
      )
      .all(classId);
    res.json({ students });
  });

  router.get('/teacher/attendance', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const classId = parseIntId(req.query.classId);
    const date = cleanStr(req.query.date, 20) || new Date().toISOString().slice(0, 10);
    if (!classId || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'Not assigned to this class.' });
      return;
    }
    const rows = db
      .prepare(
        `SELECT u.id as studentUserId, u.full_name as fullName, sp.admission_no as admissionNo, sp.roll_no as rollNo,
                ar.status, ar.remarks
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN attendance_records ar ON ar.student_user_id = u.id AND ar.date = ?
         WHERE sp.class_id = ? AND u.is_active = 1
         ORDER BY sp.roll_no ASC`
      )
      .all(date, classId);
    const history = db
      .prepare(
        `SELECT date,
                SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent,
                SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
         FROM attendance_records WHERE class_id = ?
         GROUP BY date ORDER BY date DESC LIMIT 14`
      )
      .all(classId);
    res.json({ date, classId, rows, history });
  });

  router.post('/teacher/attendance', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const date = cleanStr(body.date, 20);
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!classId || !date || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'Not authorised to mark attendance for this class.' });
      return;
    }
    const validStatuses = new Set(['present', 'absent', 'late', 'half_day', 'approved_leave']);
    const year = getCurrentAcademicYear();
    const upsert = db.prepare(
      `INSERT INTO attendance_records (student_user_id, class_id, academic_year_id, date, status, remarks, marked_by_user_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(student_user_id, date) DO UPDATE SET
         status = excluded.status,
         remarks = excluded.remarks,
         marked_by_user_id = excluded.marked_by_user_id,
         updated_at = datetime('now')`
    );
    for (const rawEntry of entries) {
      const entry = rawEntry as Record<string, unknown>;
      const studentUserId = parseIntId(entry.studentUserId);
      const status = cleanStr(entry.status, 30);
      const remarks = cleanStr(entry.remarks, 200);
      if (!studentUserId || !validStatuses.has(status)) continue;
      const belongs = db.prepare('SELECT id FROM student_profiles WHERE user_id = ? AND class_id = ?').get(studentUserId, classId);
      if (!belongs) continue;
      upsert.run(studentUserId, classId, year.id, date, status, remarks, req.user!.userId);
      if (status === 'absent' || status === 'late') {
        const stu = db.prepare('SELECT full_name FROM users WHERE id = ?').get(studentUserId) as { full_name: string } | undefined;
        for (const parentId of getLinkedParentIdsForStudent(studentUserId)) {
          createNotification({
            userId: parentId,
            type: 'attendance',
            title: `Attendance Alert: ${stu?.full_name || 'Student'}`,
            message: `Marked ${status.replace('_', ' ')} on ${date}.${remarks ? ` Note: ${remarks}` : ''}`,
            linkPath: '/portal/parent',
          });
        }
      }
    }
    res.json({ success: true });
  });

  // Teacher Homework
  router.get('/teacher/homework', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const list = db
      .prepare(
        `SELECT h.*, c.name as className, c.section, s.name as subjectName, uf.original_name as attachmentName,
                (SELECT COUNT(*) FROM student_submissions ss WHERE ss.homework_id = h.id) as submissionCount
         FROM homework h
         JOIN classes c ON c.id = h.class_id
         JOIN subjects s ON s.id = h.subject_id
         LEFT JOIN uploaded_files uf ON uf.id = h.attachment_file_id
         WHERE h.teacher_user_id = ?
         ORDER BY h.id DESC`
      )
      .all(req.user!.userId);
    res.json({ homework: list });
  });

  router.post('/teacher/homework', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const title = cleanStr(body.title, 180);
    const instructions = cleanMultiline(body.instructions, 2000);
    const dueDate = cleanStr(body.dueDate, 20);
    const allowSubmission = body.allowSubmission === false ? 0 : 1;
    const attachmentFileId = cleanStr(body.attachmentFileId, 80) || null;
    if (!classId || !subjectId || title.length < 3 || instructions.length < 5 || !dueDate) {
      res.status(400).json({ error: 'Class, subject, title, instructions, and due date are required.' });
      return;
    }
    if (!assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        `INSERT INTO homework (class_id, subject_id, teacher_user_id, academic_year_id, title, instructions, due_date, allow_submission, attachment_file_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(classId, subjectId, req.user!.userId, year.id, title, instructions, dueDate, allowSubmission, attachmentFileId);

    const students = db.prepare('SELECT user_id FROM student_profiles WHERE class_id = ?').all(classId) as { user_id: number }[];
    const notifiedParents = new Set<number>();
    for (const s of students) {
      createNotification({
        userId: s.user_id,
        type: 'homework',
        title: `New Homework: ${title}`,
        message: `Due ${dueDate}.`,
        linkPath: '/portal/student',
      });
      for (const pid of getLinkedParentIdsForStudent(s.user_id)) {
        if (!notifiedParents.has(pid)) {
          notifiedParents.add(pid);
          createNotification({
            userId: pid,
            type: 'homework',
            title: `Homework Assigned: ${title}`,
            message: `Due ${dueDate}.`,
            linkPath: '/portal/parent',
          });
        }
      }
    }
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.get('/teacher/homework/:hwId/submissions', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const hwId = parseIntId(req.params.hwId);
    const hw = hwId
      ? (db.prepare('SELECT id, class_id FROM homework WHERE id = ? AND teacher_user_id = ?').get(hwId, req.user!.userId) as
          | { id: number; class_id: number }
          | undefined)
      : undefined;
    if (!hw) {
      res.status(403).json({ error: 'Homework not found or not assigned by you.' });
      return;
    }
    const submissions = db
      .prepare(
        `SELECT u.id as studentUserId, u.full_name as studentName, sp.admission_no as admissionNo, sp.roll_no as rollNo,
                ss.id as submissionId, ss.answer_text as answerText, ss.attachment_file_id as attachmentFileId,
                ss.status, ss.teacher_feedback as teacherFeedback, ss.submitted_at as submittedAt, ss.reviewed_at as reviewedAt,
                uf.original_name as attachmentName
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN student_submissions ss ON ss.student_user_id = u.id AND ss.homework_id = ?
         LEFT JOIN uploaded_files uf ON uf.id = ss.attachment_file_id
         WHERE sp.class_id = ? AND u.is_active = 1
         ORDER BY sp.roll_no ASC`
      )
      .all(hw.id, hw.class_id);
    res.json({ submissions });
  });

  router.patch('/teacher/submissions/:subId', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const subId = parseIntId(req.params.subId);
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'reviewed' || body.status === 'resubmission_required' ? body.status : null;
    const teacherFeedback = cleanMultiline(body.teacherFeedback, 1000);
    if (!subId || !status) {
      res.status(400).json({ error: 'Valid submission id and status required.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT ss.student_user_id, h.teacher_user_id, h.title
         FROM student_submissions ss JOIN homework h ON h.id = ss.homework_id WHERE ss.id = ?`
      )
      .get(subId) as { student_user_id: number; teacher_user_id: number; title: string } | undefined;
    if (!row || row.teacher_user_id !== req.user!.userId) {
      res.status(403).json({ error: 'Not authorised to review this submission.' });
      return;
    }
    db.prepare(
      "UPDATE student_submissions SET status = ?, teacher_feedback = ?, reviewed_by_user_id = ?, reviewed_at = datetime('now') WHERE id = ?"
    ).run(status, teacherFeedback, req.user!.userId, subId);
    createNotification({
      userId: row.student_user_id,
      type: 'homework',
      title: `Homework ${status === 'reviewed' ? 'Reviewed' : 'Resubmission Requested'}`,
      message: `${row.title}${teacherFeedback ? ` — ${teacherFeedback}` : ''}`,
      linkPath: '/portal/student',
    });
    res.json({ success: true });
  });

  // Teacher Lesson Plans
  router.get('/teacher/lesson-plans', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const plans = db
      .prepare(
        `SELECT lp.*, c.name as className, c.section, s.name as subjectName
         FROM lesson_plans lp
         JOIN classes c ON c.id = lp.class_id
         JOIN subjects s ON s.id = lp.subject_id
         WHERE lp.teacher_user_id = ?
         ORDER BY lp.planned_date DESC, lp.id DESC`
      )
      .all(req.user!.userId);
    res.json({ plans });
  });

  router.post('/teacher/lesson-plans', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const unitTitle = cleanStr(body.unitTitle, 180);
    const objectives = cleanMultiline(body.objectives, 1200);
    const plannedDate = cleanStr(body.plannedDate, 20) || new Date().toISOString().slice(0, 10);
    const notes = cleanMultiline(body.notes, 800);
    if (!classId || !subjectId || !unitTitle || !objectives || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(400).json({ error: 'Assigned class, subject, unit title, and learning objectives are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        "INSERT INTO lesson_plans (teacher_user_id, class_id, subject_id, academic_year_id, unit_title, objectives, planned_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', ?)"
      )
      .run(req.user!.userId, classId, subjectId, year.id, unitTitle, objectives, plannedDate, notes);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.patch('/teacher/lesson-plans/:id', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const status = ['planned', 'in_progress', 'completed'].includes(String((req.body as Record<string, unknown>).status))
      ? String((req.body as Record<string, unknown>).status)
      : null;
    if (!id || !status) {
      res.status(400).json({ error: 'Valid lesson plan id and status required.' });
      return;
    }
    db.prepare('UPDATE lesson_plans SET status = ? WHERE id = ? AND teacher_user_id = ?').run(status, id, req.user!.userId);
    res.json({ success: true });
  });

  router.delete('/teacher/lesson-plans/:id', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM lesson_plans WHERE id = ? AND teacher_user_id = ?').run(id, req.user!.userId);
    res.json({ success: true });
  });

  // Teacher Study Materials
  router.get('/teacher/materials', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const materials = db
      .prepare(
        `SELECT sm.*, s.name as subjectName, c.name as className, c.section, uf.original_name as fileName
         FROM study_materials sm
         JOIN subjects s ON s.id = sm.subject_id
         LEFT JOIN classes c ON c.id = sm.class_id
         LEFT JOIN uploaded_files uf ON uf.id = sm.file_id
         WHERE sm.uploaded_by_user_id = ?
         ORDER BY sm.id DESC`
      )
      .all(req.user!.userId);
    res.json({ materials });
  });

  router.post('/teacher/materials', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const title = cleanStr(body.title, 160);
    const chapter = cleanStr(body.chapter, 100);
    const resourceType = ['Notes', 'Worksheet', 'Practice Questions', 'Reference Document', 'Revision Resource'].includes(
      String(body.resourceType)
    )
      ? String(body.resourceType)
      : 'Notes';
    const description = cleanStr(body.description, 600);
    const fileId = cleanStr(body.fileId, 80) || null;
    if (!classId || !subjectId || !title || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'Assigned class, subject, and title are required.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const info = db
      .prepare(
        `INSERT INTO study_materials
         (class_id, subject_id, academic_year_id, uploaded_by_user_id, title, chapter, resource_type, description, file_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(classId, subjectId, year.id, req.user!.userId, title, chapter, resourceType, description, fileId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/teacher/materials/:id', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    if (id) db.prepare('DELETE FROM study_materials WHERE id = ? AND uploaded_by_user_id = ?').run(id, req.user!.userId);
    res.json({ success: true });
  });

  // Teacher Exam Marks & Performance Analytics
  router.get('/teacher/exams', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const exams = db.prepare('SELECT * FROM examinations ORDER BY start_date DESC').all();
    const schedules = db
      .prepare(
        `SELECT es.*, c.name as className, c.section, s.name as subjectName
         FROM exam_schedules es
         JOIN classes c ON c.id = es.class_id
         JOIN subjects s ON s.id = es.subject_id
         WHERE es.class_id IN (
           SELECT class_id FROM teacher_assignments WHERE teacher_user_id = ?
           UNION SELECT id FROM classes WHERE class_teacher_user_id = ?
         )`
      )
      .all(req.user!.userId, req.user!.userId);
    res.json({ exams, schedules });
  });

  router.get('/teacher/marks', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const examId = parseIntId(req.query.examId);
    const classId = parseIntId(req.query.classId);
    const subjectId = parseIntId(req.query.subjectId);
    if (!examId || !classId || !subjectId || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'Valid exam, assigned class, and subject required.' });
      return;
    }
    const rows = db
      .prepare(
        `SELECT u.id as studentUserId, u.full_name as fullName, sp.admission_no as admissionNo, sp.roll_no as rollNo,
                em.marks_obtained as marksObtained, em.max_marks as maxMarks, em.grade, em.teacher_remark as teacherRemark
         FROM users u
         JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN exam_marks em ON em.student_user_id = u.id AND em.exam_id = ? AND em.subject_id = ?
         WHERE sp.class_id = ? AND u.is_active = 1
         ORDER BY sp.roll_no ASC`
      )
      .all(examId, subjectId, classId);
    res.json({ rows });
  });

  router.post('/teacher/marks', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const examId = parseIntId(body.examId);
    const classId = parseIntId(body.classId);
    const subjectId = parseIntId(body.subjectId);
    const maxMarks = Number(body.maxMarks) > 0 ? Number(body.maxMarks) : 100;
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!examId || !classId || !subjectId || !assertTeacherAssignedToClass(req.user!.userId, classId)) {
      res.status(403).json({ error: 'Not authorised to enter marks for this class.' });
      return;
    }
    const upsert = db.prepare(
      `INSERT INTO exam_marks (exam_id, student_user_id, subject_id, marks_obtained, max_marks, grade, teacher_remark, entered_by_user_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(exam_id, student_user_id, subject_id) DO UPDATE SET
         marks_obtained = excluded.marks_obtained,
         max_marks = excluded.max_marks,
         grade = excluded.grade,
         teacher_remark = excluded.teacher_remark,
         entered_by_user_id = excluded.entered_by_user_id,
         updated_at = datetime('now')`
    );
    for (const rawEntry of entries) {
      const entry = rawEntry as Record<string, unknown>;
      const studentUserId = parseIntId(entry.studentUserId);
      const marks = Number(entry.marksObtained);
      const remark = cleanStr(entry.teacherRemark, 240);
      if (!studentUserId || !Number.isFinite(marks) || marks < 0 || marks > maxMarks) continue;
      const belongs = db.prepare('SELECT id FROM student_profiles WHERE user_id = ? AND class_id = ?').get(studentUserId, classId);
      if (!belongs) continue;
      upsert.run(examId, studentUserId, subjectId, marks, maxMarks, computeGrade(marks, maxMarks), remark, req.user!.userId);
    }
    res.json({ success: true });
  });

  // Teacher Student Remarks
  router.get('/teacher/remarks', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const remarks = db
      .prepare(
        `SELECT sr.id, sr.student_user_id as studentUserId, sr.category, sr.remark, sr.created_at as createdAt,
                u.full_name as studentName, sp.admission_no as admissionNo, c.name as className, c.section
         FROM student_remarks sr
         JOIN users u ON u.id = sr.student_user_id
         JOIN student_profiles sp ON sp.user_id = u.id
         JOIN classes c ON c.id = sp.class_id
         WHERE sr.teacher_user_id = ?
         ORDER BY sr.id DESC LIMIT 60`
      )
      .all(req.user!.userId);
    res.json({ remarks });
  });

  router.post('/teacher/remarks', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const studentUserId = parseIntId(body.studentUserId);
    const category = cleanStr(body.category, 40) || 'Academic';
    const remark = cleanMultiline(body.remark, 600);
    if (!studentUserId || remark.length < 3) {
      res.status(400).json({ error: 'Student and remark text are required.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentUserId) as
      | { class_id: number }
      | undefined;
    if (!sp || !assertTeacherAssignedToClass(req.user!.userId, sp.class_id)) {
      res.status(403).json({ error: 'Student is not in your assigned classes.' });
      return;
    }
    const year = getCurrentAcademicYear();
    db.prepare(
      'INSERT INTO student_remarks (student_user_id, teacher_user_id, academic_year_id, category, remark) VALUES (?, ?, ?, ?, ?)'
    ).run(studentUserId, req.user!.userId, year.id, category, remark);
    for (const pid of getLinkedParentIdsForStudent(studentUserId)) {
      createNotification({
        userId: pid,
        type: 'remark',
        title: `Teacher Remark (${category})`,
        message: remark.slice(0, 120),
        linkPath: '/portal/parent',
      });
    }
    res.status(201).json({ success: true });
  });

  // Teacher Student Leave Review & Personal Staff Leave Requests
  router.get('/teacher/leave-requests', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const requests = db
      .prepare(
        `SELECT lr.*, su.full_name as studentName, sp.admission_no as admissionNo, c.name as className, c.section,
                pu.full_name as parentName
         FROM student_leave_requests lr
         JOIN users su ON su.id = lr.student_user_id
         JOIN student_profiles sp ON sp.user_id = su.id
         JOIN classes c ON c.id = sp.class_id
         JOIN users pu ON pu.id = lr.parent_user_id
         WHERE sp.class_id IN (
           SELECT class_id FROM teacher_assignments WHERE teacher_user_id = ?
           UNION SELECT id FROM classes WHERE class_teacher_user_id = ?
         )
         ORDER BY lr.id DESC`
      )
      .all(req.user!.userId, req.user!.userId);
    res.json({ requests });
  });

  router.patch('/teacher/leave-requests/:id', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'approved' || body.status === 'rejected' ? body.status : null;
    const reviewNote = cleanStr(body.reviewNote, 300);
    if (!id || !status) {
      res.status(400).json({ error: 'Valid leave request id and decision required.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT lr.*, sp.class_id FROM student_leave_requests lr
         JOIN student_profiles sp ON sp.user_id = lr.student_user_id WHERE lr.id = ?`
      )
      .get(id) as { id: number; parent_user_id: number; class_id: number; start_date: string } | undefined;
    if (!row || !assertTeacherAssignedToClass(req.user!.userId, row.class_id)) {
      res.status(403).json({ error: 'Not authorised to review this leave request.' });
      return;
    }
    db.prepare('UPDATE student_leave_requests SET status = ?, reviewed_by_user_id = ?, review_note = ? WHERE id = ?').run(
      status,
      req.user!.userId,
      reviewNote,
      id
    );
    createNotification({
      userId: row.parent_user_id,
      type: 'leave',
      title: `Student Leave ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Leave request from ${row.start_date} was ${status}.`,
      linkPath: '/portal/parent',
    });
    res.json({ success: true });
  });

  router.get('/teacher/my-leaves', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const requests = db
      .prepare(
        `SELECT slr.*, ru.full_name as reviewedByName
         FROM staff_leave_requests slr
         LEFT JOIN users ru ON ru.id = slr.reviewed_by_user_id
         WHERE slr.teacher_user_id = ?
         ORDER BY slr.id DESC`
      )
      .all(req.user!.userId);
    res.json({ requests });
  });

  router.post('/teacher/my-leaves', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const leaveType = cleanStr(body.leaveType, 40) || 'Casual Leave';
    const startDate = cleanStr(body.startDate, 20);
    const endDate = cleanStr(body.endDate, 20);
    const reason = cleanStr(body.reason, 600);
    if (!startDate || !endDate || reason.length < 5) {
      res.status(400).json({ error: 'Start date, end date, and reason are required.' });
      return;
    }
    const info = db
      .prepare(
        'INSERT INTO staff_leave_requests (teacher_user_id, leave_type, start_date, end_date, reason) VALUES (?, ?, ?, ?, ?)'
      )
      .run(req.user!.userId, leaveType, startDate, endDate, reason);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.get('/teacher/timetable', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const entries = db
      .prepare(
        `SELECT te.*, c.name as className, c.section, s.name as subjectName
         FROM timetable_entries te
         JOIN classes c ON c.id = te.class_id
         JOIN subjects s ON s.id = te.subject_id
         WHERE te.teacher_user_id = ? AND te.is_published = 1
         ORDER BY te.day_of_week ASC, te.period_no ASC`
      )
      .all(req.user!.userId);
    res.json({ entries });
  });

  router.get('/teacher/ptm', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const slots = db
      .prepare(
        `SELECT ps.*, c.name as className, c.section
         FROM ptm_slots ps JOIN classes c ON c.id = ps.class_id
         WHERE ps.teacher_user_id = ? ORDER BY ps.meeting_date DESC`
      )
      .all(req.user!.userId);
    const bookings = db
      .prepare(
        `SELECT ptm.*, ps.meeting_date as meetingDate, ps.start_time as startTime, ps.end_time as endTime, ps.location,
                pu.full_name as parentName, su.full_name as studentName, sp.admission_no as admissionNo
         FROM parent_teacher_meetings ptm
         JOIN ptm_slots ps ON ps.id = ptm.slot_id
         JOIN users pu ON pu.id = ptm.parent_user_id
         JOIN users su ON su.id = ptm.student_user_id
         JOIN student_profiles sp ON sp.user_id = su.id
         WHERE ptm.teacher_user_id = ?
         ORDER BY ps.meeting_date DESC`
      )
      .all(req.user!.userId);
    res.json({ slots, bookings });
  });

  router.patch('/teacher/ptm/:id', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const id = parseIntId(req.params.id);
    const body = req.body as Record<string, unknown>;
    const status = ['confirmed', 'completed', 'cancelled'].includes(String(body.status)) ? String(body.status) : null;
    const teacherNote = cleanStr(body.teacherNote, 300);
    if (!id || !status) {
      res.status(400).json({ error: 'Valid PTM booking id and status required.' });
      return;
    }
    const row = db
      .prepare('SELECT id, parent_user_id FROM parent_teacher_meetings WHERE id = ? AND teacher_user_id = ?')
      .get(id, req.user!.userId) as { id: number; parent_user_id: number } | undefined;
    if (!row) {
      res.status(403).json({ error: 'Not authorised to update this meeting.' });
      return;
    }
    db.prepare('UPDATE parent_teacher_meetings SET status = ?, teacher_note = ? WHERE id = ?').run(status, teacherNote, id);
    createNotification({
      userId: row.parent_user_id,
      type: 'ptm',
      title: `PTM ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `${req.user!.fullName} updated your PTM request to ${status}.`,
      linkPath: '/portal/parent',
    });
    res.json({ success: true });
  });

  router.get('/teacher/messages', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const messages = db
      .prepare(
        `SELECT pm.*, su.full_name as senderName, su.role as senderRole,
                ru.full_name as recipientName, stu.full_name as studentName
         FROM portal_messages pm
         JOIN users su ON su.id = pm.sender_user_id
         JOIN users ru ON ru.id = pm.recipient_user_id
         LEFT JOIN users stu ON stu.id = pm.student_user_id
         WHERE pm.recipient_user_id = ? OR pm.sender_user_id = ?
         ORDER BY pm.id DESC LIMIT 60`
      )
      .all(req.user!.userId, req.user!.userId);
    const parentRecipients = db
      .prepare(
        `SELECT DISTINCT pu.id as userId, pu.full_name as fullName, stu.id as studentUserId, stu.full_name as studentName
         FROM parent_student_links psl
         JOIN users pu ON pu.id = psl.parent_user_id
         JOIN users stu ON stu.id = psl.student_user_id
         JOIN student_profiles sp ON sp.user_id = stu.id
         WHERE pu.is_active = 1 AND sp.class_id IN (
           SELECT class_id FROM teacher_assignments WHERE teacher_user_id = ?
           UNION SELECT id FROM classes WHERE class_teacher_user_id = ?
         )`
      )
      .all(req.user!.userId, req.user!.userId);
    res.json({ messages, parentRecipients });
  });

  router.post('/teacher/messages', requireAuth('teacher'), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const recipientUserId = parseIntId(body.recipientUserId);
    const studentUserId = parseIntId(body.studentUserId);
    const subject = cleanStr(body.subject, 140);
    const messageBody = cleanMultiline(body.body, 1500);
    if (!recipientUserId || !subject || !messageBody) {
      res.status(400).json({ error: 'Recipient, subject, and message are required.' });
      return;
    }
    db.prepare(
      'INSERT INTO portal_messages (sender_user_id, recipient_user_id, student_user_id, subject, body) VALUES (?, ?, ?, ?, ?)'
    ).run(req.user!.userId, recipientUserId, studentUserId, subject, messageBody);
    createNotification({
      userId: recipientUserId,
      type: 'message',
      title: `Teacher Message: ${subject}`,
      message: messageBody.slice(0, 120),
      linkPath: '/portal/parent',
    });
    res.status(201).json({ success: true });
  });

  // ===========================================================================
  // 6. STUDENT PORTAL ROUTES
  // ===========================================================================
  router.get('/student/dashboard', requireAuth('student'), (req: AuthedRequest, res) => {
    const studentId = req.user!.userId;
    const student = getStudentSummary(studentId);
    if (!student) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const classId = Number(student.classId);
    const todayDow = new Date().getDay();
    const todayTimetable =
      todayDow >= 1 && todayDow <= 6
        ? db
            .prepare(
              `SELECT te.*, s.name as subjectName, u.full_name as teacherName
               FROM timetable_entries te
               JOIN subjects s ON s.id = te.subject_id
               LEFT JOIN users u ON u.id = te.teacher_user_id
               WHERE te.class_id = ? AND te.day_of_week = ? AND te.is_published = 1
               ORDER BY te.period_no ASC`
            )
            .all(classId, todayDow)
        : [];
    const attendance = buildAttendanceBundle(studentId).overall;
    const pendingHomework = db
      .prepare(
        `SELECT h.id, h.title, h.due_date as dueDate, s.name as subjectName,
                COALESCE(ss.status, 'pending') as status
         FROM homework h
         JOIN subjects s ON s.id = h.subject_id
         LEFT JOIN student_submissions ss ON ss.homework_id = h.id AND ss.student_user_id = ?
         WHERE h.class_id = ? AND COALESCE(ss.status, 'pending') IN ('pending','resubmission_required')
         ORDER BY h.due_date ASC LIMIT 5`
      )
      .all(studentId, classId);
    const upcomingExams = db
      .prepare(
        `SELECT DISTINCT e.id, e.name, e.start_date as startDate, e.end_date as endDate
         FROM examinations e
         LEFT JOIN exam_schedules es ON es.exam_id = e.id AND es.class_id = ?
         WHERE e.end_date >= date('now')
         ORDER BY e.start_date ASC LIMIT 4`
      )
      .all(classId);
    const latestMaterials = db
      .prepare(
        `SELECT sm.id, sm.title, sm.resource_type as resourceType, sm.chapter, s.name as subjectName, sm.created_at as createdAt
         FROM study_materials sm
         JOIN subjects s ON s.id = sm.subject_id
         WHERE sm.class_id = ? OR sm.class_id IS NULL
         ORDER BY sm.id DESC LIMIT 4`
      )
      .all(classId);
    const upcomingEvents = db
      .prepare("SELECT * FROM calendar_events WHERE event_date >= date('now') ORDER BY event_date ASC LIMIT 4")
      .all();
    res.json({ student, todayTimetable, attendance, pendingHomework, upcomingExams, latestMaterials, upcomingEvents });
  });

  router.get('/student/profile', requireAuth('student'), (req: AuthedRequest, res) => {
    const profile = getStudentSummary(req.user!.userId);
    const transport = db
      .prepare(
        `SELECT ta.pickup_stop as pickupStop, tr.route_code as routeCode, tr.route_name as routeName,
                tr.departure_time as departureTime, tr.vehicle_no as vehicleNo
         FROM transport_assignments ta JOIN transport_routes tr ON tr.id = ta.route_id
         WHERE ta.student_user_id = ?`
      )
      .get(req.user!.userId);
    res.json({ profile, transport: transport || null });
  });

  router.get('/student/attendance', requireAuth('student'), (req: AuthedRequest, res) => {
    const month = cleanStr(req.query.month, 10) || undefined;
    const academicYearId = parseIntId(req.query.academicYearId);
    res.json(buildAttendanceBundle(req.user!.userId, month, academicYearId));
  });

  router.get('/student/timetable', requireAuth('student'), (req: AuthedRequest, res) => {
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { class_id: number }
      | undefined;
    const entries = sp
      ? db
          .prepare(
            `SELECT te.*, s.name as subjectName, u.full_name as teacherName
             FROM timetable_entries te
             JOIN subjects s ON s.id = te.subject_id
             LEFT JOIN users u ON u.id = te.teacher_user_id
             WHERE te.class_id = ? AND te.is_published = 1
             ORDER BY te.day_of_week ASC, te.period_no ASC`
          )
          .all(sp.class_id)
      : [];
    res.json({ entries });
  });

  router.get('/student/homework', requireAuth('student'), (req: AuthedRequest, res) => {
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { class_id: number }
      | undefined;
    if (!sp) {
      res.json({ homework: [] });
      return;
    }
    const homework = db
      .prepare(
        `SELECT h.id, h.title, h.instructions, h.due_date as dueDate, h.allow_submission as allowSubmission,
                h.attachment_file_id as attachmentFileId, uf.original_name as attachmentName,
                s.name as subjectName, u.full_name as teacherName,
                COALESCE(ss.status, 'pending') as status, ss.answer_text as answerText,
                ss.attachment_file_id as submissionFileId, sf.original_name as submissionFileName,
                ss.teacher_feedback as teacherFeedback, ss.submitted_at as submittedAt
         FROM homework h
         JOIN subjects s ON s.id = h.subject_id
         JOIN users u ON u.id = h.teacher_user_id
         LEFT JOIN uploaded_files uf ON uf.id = h.attachment_file_id
         LEFT JOIN student_submissions ss ON ss.homework_id = h.id AND ss.student_user_id = ?
         LEFT JOIN uploaded_files sf ON sf.id = ss.attachment_file_id
         WHERE h.class_id = ?
         ORDER BY h.due_date DESC, h.id DESC`
      )
      .all(req.user!.userId, sp.class_id);
    res.json({ homework });
  });

  router.post('/student/homework/:hwId/submit', requireAuth('student'), (req: AuthedRequest, res) => {
    const hwId = parseIntId(req.params.hwId);
    const body = req.body as Record<string, unknown>;
    const answerText = cleanMultiline(body.answerText, 3000);
    const attachmentFileId = cleanStr(body.attachmentFileId, 80) || null;
    if (!hwId || (!answerText && !attachmentFileId)) {
      res.status(400).json({ error: 'Please write an answer or attach a file.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { class_id: number }
      | undefined;
    const hw = db
      .prepare('SELECT id, class_id, due_date, teacher_user_id, title FROM homework WHERE id = ?')
      .get(hwId) as { id: number; class_id: number; due_date: string; teacher_user_id: number; title: string } | undefined;
    if (!sp || !hw || hw.class_id !== sp.class_id) {
      res.status(403).json({ error: 'Homework does not belong to your class.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const status = today > hw.due_date ? 'late' : 'submitted';
    db.prepare(
      `INSERT INTO student_submissions (homework_id, student_user_id, answer_text, attachment_file_id, status, submitted_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(homework_id, student_user_id) DO UPDATE SET
         answer_text = excluded.answer_text,
         attachment_file_id = COALESCE(excluded.attachment_file_id, student_submissions.attachment_file_id),
         status = excluded.status,
         submitted_at = datetime('now')`
    ).run(hwId, req.user!.userId, answerText, attachmentFileId, status);
    createNotification({
      userId: hw.teacher_user_id,
      type: 'homework',
      title: `Homework Submitted: ${hw.title}`,
      message: `${req.user!.fullName} submitted work (${status}).`,
      linkPath: '/portal/teacher',
    });
    res.json({ success: true, status });
  });

  router.get('/student/materials', requireAuth('student'), (req: AuthedRequest, res) => {
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { class_id: number }
      | undefined;
    const materials = sp
      ? db
          .prepare(
            `SELECT sm.id, sm.title, sm.chapter, sm.resource_type as resourceType, sm.description,
                    sm.file_id as fileId, sm.created_at as createdAt,
                    s.name as subjectName, u.full_name as uploadedByName, uf.original_name as fileName
             FROM study_materials sm
             JOIN subjects s ON s.id = sm.subject_id
             JOIN users u ON u.id = sm.uploaded_by_user_id
             LEFT JOIN uploaded_files uf ON uf.id = sm.file_id
             WHERE sm.class_id = ? OR sm.class_id IS NULL
             ORDER BY sm.id DESC`
          )
          .all(sp.class_id)
      : [];
    res.json({ materials });
  });

  router.post('/student/materials/:id/access', requireAuth('student'), (req: AuthedRequest, res) => {
    const materialId = parseIntId(req.params.id);
    if (materialId) {
      db.prepare('INSERT INTO study_material_access (material_id, user_id) VALUES (?, ?)').run(materialId, req.user!.userId);
    }
    res.json({ success: true });
  });

  router.get('/student/exams', requireAuth('student'), (req: AuthedRequest, res) => {
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(req.user!.userId) as
      | { class_id: number }
      | undefined;
    const schedules = sp
      ? db
          .prepare(
            `SELECT es.*, e.name as examName, s.name as subjectName
             FROM exam_schedules es
             JOIN examinations e ON e.id = es.exam_id
             JOIN subjects s ON s.id = es.subject_id
             WHERE es.class_id = ?
             ORDER BY es.exam_date ASC`
          )
          .all(sp.class_id)
      : [];
    res.json({ schedules });
  });

  router.get('/student/results', requireAuth('student'), (req: AuthedRequest, res) => {
    res.json(buildPublishedResultsBundle(req.user!.userId));
  });

  router.get('/student/progress', requireAuth('student'), (req: AuthedRequest, res) => {
    const results = buildPublishedResultsBundle(req.user!.userId);
    const remarks = db
      .prepare(
        `SELECT sr.category, sr.remark, sr.created_at as createdAt, u.full_name as teacherName
         FROM student_remarks sr JOIN users u ON u.id = sr.teacher_user_id
         WHERE sr.student_user_id = ? ORDER BY sr.id DESC LIMIT 20`
      )
      .all(req.user!.userId);
    res.json({ ...results, remarks });
  });

  router.get('/student/fees', requireAuth('student'), (req: AuthedRequest, res) => {
    const year = getCurrentAcademicYear();
    const account = db
      .prepare(
        `SELECT fa.*, ay.name as academicYear
         FROM fee_accounts fa JOIN academic_years ay ON ay.id = fa.academic_year_id
         WHERE fa.student_user_id = ? AND fa.academic_year_id = ?`
      )
      .get(req.user!.userId, year.id) as
      | { id: number; annual_fee_amount: number; due_date: string; notes: string; academicYear: string }
      | undefined;
    if (!account) {
      res.json({ configured: false });
      return;
    }
    const payments = db
      .prepare('SELECT id, amount_paid as amountPaid, payment_mode as paymentMode, receipt_no as receiptNo, paid_on as paidOn FROM fee_payments WHERE fee_account_id = ? ORDER BY paid_on DESC')
      .all(account.id) as { id: number; amountPaid: number; paymentMode: string; receiptNo: string; paidOn: string }[];
    const paidAmount = payments.reduce((sum, p) => sum + p.amountPaid, 0);
    res.json({
      configured: true,
      academicYear: account.academicYear,
      annualFeeAmount: account.annual_fee_amount,
      paidAmount,
      outstandingAmount: Math.max(0, account.annual_fee_amount - paidAmount),
      dueDate: account.due_date,
      notes: account.notes,
      payments,
    });
  });

  // ===========================================================================
  // 7. PARENT PORTAL ROUTES
  // ===========================================================================
  router.get('/parent/children', requireAuth('parent'), (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT psl.student_user_id as userId, psl.relationship
         FROM parent_student_links psl
         JOIN users u ON u.id = psl.student_user_id
         WHERE psl.parent_user_id = ? AND u.is_active = 1`
      )
      .all(req.user!.userId) as { userId: number; relationship: string }[];
    const children = rows
      .map((r) => {
        const s = getStudentSummary(r.userId);
        return s ? { ...s, relationship: r.relationship } : null;
      })
      .filter(Boolean);
    res.json({ children });
  });

  router.get('/parent/child/:studentId/dashboard', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const child = getStudentSummary(studentId);
    const classId = Number(child?.classId || 0);
    const attendanceBundle = buildAttendanceBundle(studentId);
    const recentHomework = db
      .prepare(
        `SELECT h.id, h.title, h.due_date as dueDate, s.name as subjectName, COALESCE(ss.status, 'pending') as status
         FROM homework h JOIN subjects s ON s.id = h.subject_id
         LEFT JOIN student_submissions ss ON ss.homework_id = h.id AND ss.student_user_id = ?
         WHERE h.class_id = ? ORDER BY h.due_date DESC LIMIT 5`
      )
      .all(studentId, classId);
    const upcomingExams = db
      .prepare(
        `SELECT DISTINCT e.id, e.name, e.start_date as startDate, e.end_date as endDate
         FROM examinations e
         LEFT JOIN exam_schedules es ON es.exam_id = e.id AND es.class_id = ?
         WHERE e.end_date >= date('now') ORDER BY e.start_date ASC LIMIT 4`
      )
      .all(classId);
    const results = buildPublishedResultsBundle(studentId);
    const recentRemarks = db
      .prepare(
        `SELECT sr.category, sr.remark, sr.created_at as createdAt, u.full_name as teacherName
         FROM student_remarks sr JOIN users u ON u.id = sr.teacher_user_id
         WHERE sr.student_user_id = ? ORDER BY sr.id DESC LIMIT 4`
      )
      .all(studentId);
    const upcomingEvents = db
      .prepare("SELECT * FROM calendar_events WHERE event_date >= date('now') ORDER BY event_date ASC LIMIT 4")
      .all();

    const year = getCurrentAcademicYear();
    const account = db
      .prepare('SELECT id, annual_fee_amount as annualFeeAmount, due_date as dueDate FROM fee_accounts WHERE student_user_id = ? AND academic_year_id = ?')
      .get(studentId, year.id) as { id: number; annualFeeAmount: number; dueDate: string } | undefined;
    let feeSummary = null;
    if (account) {
      const paid = (
        db.prepare('SELECT COALESCE(SUM(amount_paid), 0) as total FROM fee_payments WHERE fee_account_id = ?').get(account.id) as {
          total: number;
        }
      ).total;
      feeSummary = {
        annualFeeAmount: account.annualFeeAmount,
        paidAmount: paid,
        outstandingAmount: Math.max(0, account.annualFeeAmount - paid),
        dueDate: account.dueDate,
      };
    }

    res.json({
      child,
      todayAttendance: attendanceBundle.todayRecord,
      attendanceOverall: attendanceBundle.overall,
      recentHomework,
      upcomingExams,
      latestResult: results.latest,
      recentRemarks,
      upcomingEvents,
      feeSummary,
    });
  });

  router.get('/parent/child/:studentId/attendance', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const month = cleanStr(req.query.month, 10) || undefined;
    const academicYearId = parseIntId(req.query.academicYearId);
    res.json(buildAttendanceBundle(studentId, month, academicYearId));
  });

  router.get('/parent/child/:studentId/homework', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    if (!sp) {
      res.json({ homework: [] });
      return;
    }
    const homework = db
      .prepare(
        `SELECT h.id, h.title, h.instructions, h.due_date as dueDate, h.created_at as createdAt,
                h.attachment_file_id as attachmentFileId, uf.original_name as attachmentName,
                s.name as subjectName, u.full_name as teacherName,
                COALESCE(ss.status, 'pending') as status, ss.teacher_feedback as teacherFeedback,
                ss.submitted_at as submittedAt, ss.reviewed_at as reviewedAt
         FROM homework h
         JOIN subjects s ON s.id = h.subject_id
         JOIN users u ON u.id = h.teacher_user_id
         LEFT JOIN uploaded_files uf ON uf.id = h.attachment_file_id
         LEFT JOIN student_submissions ss ON ss.homework_id = h.id AND ss.student_user_id = ?
         WHERE h.class_id = ?
         ORDER BY h.due_date DESC, h.id DESC`
      )
      .all(studentId, sp.class_id);
    res.json({ homework });
  });

  router.get('/parent/child/:studentId/performance', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const child = getStudentSummary(studentId);
    const results = buildPublishedResultsBundle(studentId);
    const remarks = db
      .prepare(
        `SELECT sr.category, sr.remark, sr.created_at as createdAt, u.full_name as teacherName
         FROM student_remarks sr JOIN users u ON u.id = sr.teacher_user_id
         WHERE sr.student_user_id = ? ORDER BY sr.id DESC LIMIT 30`
      )
      .all(studentId);
    res.json({ child, ...results, remarks });
  });

  router.get('/parent/child/:studentId/timetable', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    const entries = sp
      ? db
          .prepare(
            `SELECT te.*, s.name as subjectName, u.full_name as teacherName
             FROM timetable_entries te
             JOIN subjects s ON s.id = te.subject_id
             LEFT JOIN users u ON u.id = te.teacher_user_id
             WHERE te.class_id = ? AND te.is_published = 1
             ORDER BY te.day_of_week ASC, te.period_no ASC`
          )
          .all(sp.class_id)
      : [];
    const examSchedule = sp
      ? db
          .prepare(
            `SELECT es.*, s.name as subjectName, e.name as examName
             FROM exam_schedules es
             JOIN subjects s ON s.id = es.subject_id
             JOIN examinations e ON e.id = es.exam_id
             WHERE es.class_id = ? ORDER BY es.exam_date ASC`
          )
          .all(sp.class_id)
      : [];
    res.json({ entries, examSchedule });
  });

  router.get('/parent/child/:studentId/materials', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    const materials = sp
      ? db
          .prepare(
            `SELECT sm.id, sm.title, sm.chapter, sm.resource_type as resourceType, sm.description,
                    sm.file_id as fileId, sm.created_at as createdAt,
                    s.name as subjectName, u.full_name as uploadedByName, uf.original_name as fileName
             FROM study_materials sm
             JOIN subjects s ON s.id = sm.subject_id
             JOIN users u ON u.id = sm.uploaded_by_user_id
             LEFT JOIN uploaded_files uf ON uf.id = sm.file_id
             WHERE sm.class_id = ? OR sm.class_id IS NULL
             ORDER BY sm.id DESC`
          )
          .all(sp.class_id)
      : [];
    res.json({ materials });
  });

  router.get('/parent/child/:studentId/fees', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const year = getCurrentAcademicYear();
    const account = db
      .prepare(
        `SELECT fa.*, ay.name as academicYear
         FROM fee_accounts fa JOIN academic_years ay ON ay.id = fa.academic_year_id
         WHERE fa.student_user_id = ? AND fa.academic_year_id = ?`
      )
      .get(studentId, year.id) as
      | { id: number; annual_fee_amount: number; due_date: string; notes: string; academicYear: string }
      | undefined;
    if (!account) {
      res.json({ configured: false });
      return;
    }
    const payments = db
      .prepare('SELECT id, amount_paid as amountPaid, payment_mode as paymentMode, receipt_no as receiptNo, paid_on as paidOn FROM fee_payments WHERE fee_account_id = ? ORDER BY paid_on DESC')
      .all(account.id) as { id: number; amountPaid: number; paymentMode: string; receiptNo: string; paidOn: string }[];
    const paidAmount = payments.reduce((sum, p) => sum + p.amountPaid, 0);
    res.json({
      configured: true,
      academicYear: account.academicYear,
      annualFeeAmount: account.annual_fee_amount,
      paidAmount,
      outstandingAmount: Math.max(0, account.annual_fee_amount - paidAmount),
      dueDate: account.due_date,
      notes: account.notes,
      payments,
    });
  });

  router.get('/parent/child/:studentId/leave-requests', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const requests = db
      .prepare(
        `SELECT lr.*, uf.original_name as attachmentName, ru.full_name as reviewedByName
         FROM student_leave_requests lr
         LEFT JOIN uploaded_files uf ON uf.id = lr.attachment_file_id
         LEFT JOIN users ru ON ru.id = lr.reviewed_by_user_id
         WHERE lr.student_user_id = ? AND lr.parent_user_id = ?
         ORDER BY lr.id DESC`
      )
      .all(studentId, req.user!.userId);
    res.json({ requests });
  });

  router.post('/parent/child/:studentId/leave-requests', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const startDate = cleanStr(body.startDate, 20);
    const endDate = cleanStr(body.endDate, 20);
    const reason = cleanStr(body.reason, 600);
    const attachmentFileId = cleanStr(body.attachmentFileId, 80) || null;
    if (!startDate || !endDate || reason.length < 5) {
      res.status(400).json({ error: 'Start date, end date, and reason are required.' });
      return;
    }
    const info = db
      .prepare(
        'INSERT INTO student_leave_requests (student_user_id, parent_user_id, start_date, end_date, reason, attachment_file_id) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(studentId, req.user!.userId, startDate, endDate, reason, attachmentFileId);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.get('/parent/child/:studentId/ptm', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    const availableSlots = sp
      ? db
          .prepare(
            `SELECT ps.*, u.full_name as teacherName
             FROM ptm_slots ps JOIN users u ON u.id = ps.teacher_user_id
             WHERE ps.class_id = ? AND ps.is_active = 1 AND ps.meeting_date >= date('now')
             ORDER BY ps.meeting_date ASC, ps.start_time ASC`
          )
          .all(sp.class_id)
      : [];
    const bookings = db
      .prepare(
        `SELECT ptm.*, ps.meeting_date as meetingDate, ps.start_time as startTime, ps.end_time as endTime, ps.location,
                u.full_name as teacherName
         FROM parent_teacher_meetings ptm
         JOIN ptm_slots ps ON ps.id = ptm.slot_id
         JOIN users u ON u.id = ptm.teacher_user_id
         WHERE ptm.parent_user_id = ? AND ptm.student_user_id = ?
         ORDER BY ps.meeting_date DESC`
      )
      .all(req.user!.userId, studentId);
    res.json({ availableSlots, bookings });
  });

  router.post('/parent/child/:studentId/ptm', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const slotId = parseIntId(body.slotId);
    const parentNote = cleanStr(body.parentNote, 300);
    if (!slotId) {
      res.status(400).json({ error: 'Please select an available time slot.' });
      return;
    }
    const slot = db.prepare('SELECT * FROM ptm_slots WHERE id = ? AND is_active = 1').get(slotId) as
      | { id: number; teacher_user_id: number; class_id: number; meeting_date: string }
      | undefined;
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    if (!slot || !sp || slot.class_id !== sp.class_id) {
      res.status(403).json({ error: 'Selected meeting slot does not belong to your child\'s class.' });
      return;
    }
    try {
      const info = db
        .prepare(
          'INSERT INTO parent_teacher_meetings (slot_id, parent_user_id, student_user_id, teacher_user_id, parent_note) VALUES (?, ?, ?, ?, ?)'
        )
        .run(slot.id, req.user!.userId, studentId, slot.teacher_user_id, parentNote);
      createNotification({
        userId: slot.teacher_user_id,
        type: 'ptm',
        title: 'New PTM Slot Request',
        message: `${req.user!.fullName} requested a meeting on ${slot.meeting_date}.`,
        linkPath: '/portal/teacher',
      });
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'You have already booked this meeting slot for this child.' });
    }
  });

  router.get('/parent/child/:studentId/messages', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    const authorisedRecipients = sp
      ? db
          .prepare(
            `SELECT DISTINCT u.id as userId, u.full_name as fullName, u.role, 'School Administration' as context
             FROM users u WHERE u.role = 'admin' AND u.is_active = 1
             UNION
             SELECT DISTINCT u.id as userId, u.full_name as fullName, u.role, s.name as context
             FROM teacher_assignments ta
             JOIN users u ON u.id = ta.teacher_user_id
             JOIN subjects s ON s.id = ta.subject_id
             WHERE ta.class_id = ? AND u.is_active = 1`
          )
          .all(sp.class_id)
      : [];
    const messages = db
      .prepare(
        `SELECT pm.*, su.full_name as senderName, su.role as senderRole, ru.full_name as recipientName
         FROM portal_messages pm
         JOIN users su ON su.id = pm.sender_user_id
         JOIN users ru ON ru.id = pm.recipient_user_id
         WHERE (pm.sender_user_id = ? OR pm.recipient_user_id = ?) AND (pm.student_user_id = ? OR pm.student_user_id IS NULL)
         ORDER BY pm.id DESC LIMIT 60`
      )
      .all(req.user!.userId, req.user!.userId, studentId);
    res.json({ authorisedRecipients, messages });
  });

  router.post('/parent/child/:studentId/messages', requireAuth('parent'), (req: AuthedRequest, res) => {
    const studentId = parseIntId(req.params.studentId);
    if (!studentId || !assertParentOwnsStudent(req.user!.userId, studentId)) {
      res.status(403).json({ error: 'Access denied for this student.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const recipientUserId = parseIntId(body.recipientUserId);
    const subject = cleanStr(body.subject, 140);
    const messageBody = cleanMultiline(body.body, 1500);
    if (!recipientUserId || !subject || messageBody.length < 5) {
      res.status(400).json({ error: 'Recipient, subject, and message are required.' });
      return;
    }
    const recipient = db.prepare('SELECT id, role FROM users WHERE id = ? AND is_active = 1').get(recipientUserId) as
      | { id: number; role: string }
      | undefined;
    const sp = db.prepare('SELECT class_id FROM student_profiles WHERE user_id = ?').get(studentId) as
      | { class_id: number }
      | undefined;
    const authorised =
      recipient &&
      (recipient.role === 'admin' || (recipient.role === 'teacher' && sp && assertTeacherAssignedToClass(recipient.id, sp.class_id)));
    if (!authorised) {
      res.status(403).json({ error: 'You can only message School Administration or teachers assigned to your child.' });
      return;
    }
    db.prepare(
      'INSERT INTO portal_messages (sender_user_id, recipient_user_id, student_user_id, subject, body) VALUES (?, ?, ?, ?, ?)'
    ).run(req.user!.userId, recipientUserId, studentId, subject, messageBody);
    createNotification({
      userId: recipientUserId,
      type: 'message',
      title: `Parent Message: ${subject}`,
      message: `${req.user!.fullName}: ${messageBody.slice(0, 120)}`,
      linkPath: recipient.role === 'admin' ? '/portal/admin' : '/portal/teacher',
    });
    res.status(201).json({ success: true });
  });

  return router;
}
