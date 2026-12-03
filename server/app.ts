import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { Express, NextFunction, Request, Response } from 'express';
import {
  DEFAULT_CMS,
  type CareerOpening,
  type CmsData,
  type EventItem,
  type GalleryItem,
  type HomepageCms,
  type NoticeItem,
  type SchoolProfileCms,
  type TestimonialItem,
} from '../src/data/defaultCms.ts';
import { verifyErpToken } from './erp/auth.ts';
import { DATA_DIR, db, logAudit } from './erp/db.ts';
import { createErpRouter } from './erp/routes.ts';

dotenv.config();

const CMS_FILE = path.join(DATA_DIR, 'vvps_cms.json');
const ENQUIRIES_FILE = path.join(DATA_DIR, 'vvps_enquiries.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'vvps_admin_auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface EnquiryRecord {
  id: string;
  type: 'admission' | 'contact';
  createdAt: string;
  parentName?: string;
  studentName?: string;
  applyingClass?: string;
  name?: string;
  subject?: string;
  phone: string;
  email: string;
  message: string;
  consent: boolean;
}

interface AdminAuthStore {
  salt: string;
  hash: string;
  createdAt: string;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T): void {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data file path');
  }
  const tmpPath = `${resolved}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, resolved);
}

try {
  if (!fs.existsSync(CMS_FILE)) {
    writeJsonFile(CMS_FILE, DEFAULT_CMS);
  }
  if (!fs.existsSync(ENQUIRIES_FILE)) {
    writeJsonFile(ENQUIRIES_FILE, []);
  }
} catch {
  // Keep in-memory fallback if storage write fails
}

const submissionLog = new Map<string, number[]>();
function isRateLimited(ip: string, limit = 12, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const timestamps = (submissionLog.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= limit) {
    submissionLog.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  submissionLog.set(ip, timestamps);
  return false;
}

function cleanText(input: unknown, maxLen = 500): string {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 8 * 60 * 60 * 1000,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { exp?: number; role?: string };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function getAuthMode(): 'env_configured' | 'claimed' | 'needs_setup' {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return 'env_configured';
  }
  const auth = readJsonFile<Partial<AdminAuthStore>>(ADMIN_AUTH_FILE, {});
  if (auth.salt && auth.hash) {
    return 'claimed';
  }
  return 'needs_setup';
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authorised staff sign-in required.' });
    return;
  }
  if (verifySessionToken(token)) {
    next();
    return;
  }
  const erpUser = verifyErpToken(token);
  if (erpUser && erpUser.role === 'admin') {
    next();
    return;
  }
  res.status(401).json({ error: 'Authorised staff sign-in required.' });
}

function readCms(): CmsData {
  const stored = readJsonFile<Partial<CmsData>>(CMS_FILE, DEFAULT_CMS);
  return {
    schoolProfile: { ...DEFAULT_CMS.schoolProfile, ...(stored.schoolProfile || {}) },
    homepage: { ...DEFAULT_CMS.homepage, ...(stored.homepage || {}) },
    announcement: { ...DEFAULT_CMS.announcement, ...(stored.announcement || {}) },
    notices: Array.isArray(stored.notices) ? stored.notices : DEFAULT_CMS.notices,
    events: Array.isArray(stored.events) ? stored.events : DEFAULT_CMS.events,
    news: Array.isArray(stored.news) ? stored.news : DEFAULT_CMS.news,
    achievements: Array.isArray(stored.achievements) ? stored.achievements : DEFAULT_CMS.achievements,
    gallery: Array.isArray(stored.gallery) ? stored.gallery : DEFAULT_CMS.gallery,
    testimonials: Array.isArray(stored.testimonials) ? stored.testimonials : DEFAULT_CMS.testimonials,
    downloads: Array.isArray(stored.downloads) ? stored.downloads : DEFAULT_CMS.downloads,
    careers: Array.isArray(stored.careers) ? stored.careers : DEFAULT_CMS.careers,
    faqs: Array.isArray(stored.faqs) ? stored.faqs : DEFAULT_CMS.faqs,
    admissionsConfig: { ...DEFAULT_CMS.admissionsConfig, ...(stored.admissionsConfig || {}) },
  };
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/site-config', (_req, res) => {
    const cms = readCms();
    res.json(cms);
  });

  app.post('/api/enquiries/admission', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (cleanText(body._gotcha, 40)) {
      res.status(200).json({ success: true, referenceId: 'VVPS-ADM-OK' });
      return;
    }
    const parentName = cleanText(body.parentName, 120);
    const studentName = cleanText(body.studentName, 120);
    const applyingClass = cleanText(body.applyingClass, 60);
    const dob = cleanText(body.dob, 20);
    const previousSchool = cleanText(body.previousSchool, 140);
    const phone = cleanText(body.phone, 24);
    const email = cleanText(body.email, 140);
    const message = cleanText(body.message, 1000);
    const consent = Boolean(body.consent);

    if (parentName.length < 2 || studentName.length < 2) {
      res.status(400).json({ error: 'Please enter both parent and student names.' });
      return;
    }
    if (!applyingClass) {
      res.status(400).json({ error: 'Please select the class you are applying for.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!consent) {
      res.status(400).json({ error: 'Please confirm consent so the School Office can follow up.' });
      return;
    }

    const refId = `VVPS-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO admission_applications
       (reference_id, parent_name, student_name, applying_class, dob, phone, email, previous_school, message, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    ).run(refId, parentName, studentName, applyingClass, dob, phone, email, previousSchool, message);

    const record: EnquiryRecord = {
      id: refId,
      type: 'admission',
      createdAt: new Date().toISOString(),
      parentName,
      studentName,
      applyingClass,
      phone,
      email,
      message,
      consent,
    };
    const existing = readJsonFile<EnquiryRecord[]>(ENQUIRIES_FILE, []);
    existing.unshift(record);
    writeJsonFile(ENQUIRIES_FILE, existing.slice(0, 500));

    res.status(201).json({
      success: true,
      referenceId: refId,
      message: 'Your admission enquiry has been recorded by the Vikas Valley Admissions Desk.',
    });
  });

  app.get('/api/enquiries/admission-status', (req, res) => {
    const ref = cleanText(req.query.ref, 40).toUpperCase();
    const phone = cleanText(req.query.phone, 24).replace(/\D/g, '');
    if (!ref || phone.length < 4) {
      res.status(400).json({ error: 'Enter your Reference ID and registered phone number.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT reference_id as referenceId, student_name as studentName, parent_name as parentName,
                applying_class as applyingClass, phone, status, office_notes as officeNotes,
                created_at as createdAt, updated_at as updatedAt
         FROM admission_applications WHERE upper(reference_id) = ?`
      )
      .get(ref) as
      | {
          referenceId: string;
          studentName: string;
          parentName: string;
          applyingClass: string;
          phone: string;
          status: string;
          officeNotes: string;
          createdAt: string;
          updatedAt: string;
        }
      | undefined;

    if (!row || !row.phone.replace(/\D/g, '').endsWith(phone.slice(-6))) {
      res.status(404).json({ error: 'No matching admission enquiry found for that Reference ID and phone.' });
      return;
    }
    res.json({
      application: {
        referenceId: row.referenceId,
        studentName: row.studentName,
        parentName: row.parentName,
        applyingClass: row.applyingClass,
        status: row.status,
        officeNotes: row.officeNotes,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    });
  });

  app.post('/api/enquiries/contact', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (cleanText(body._gotcha, 40)) {
      res.status(200).json({ success: true, referenceId: 'VVPS-CON-OK' });
      return;
    }
    const name = cleanText(body.name, 120);
    const subject = cleanText(body.subject, 120);
    const phone = cleanText(body.phone, 24);
    const email = cleanText(body.email, 140);
    const message = cleanText(body.message, 1200);
    const consent = Boolean(body.consent);

    if (name.length < 2 || !isValidPhone(phone) || message.length < 10 || !consent) {
      res.status(400).json({ error: 'Please complete name, valid phone, message (10+ chars), and consent.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const record: EnquiryRecord = {
      id: `VVPS-CON-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      type: 'contact',
      createdAt: new Date().toISOString(),
      name,
      subject: subject || 'General Enquiry',
      phone,
      email,
      message,
      consent,
    };
    const existing = readJsonFile<EnquiryRecord[]>(ENQUIRIES_FILE, []);
    existing.unshift(record);
    writeJsonFile(ENQUIRIES_FILE, existing.slice(0, 500));
    res.status(201).json({
      success: true,
      referenceId: record.id,
      message: 'Thank you. Your message has been logged for the Vikas Valley School Office.',
    });
  });

  app.post('/api/careers/apply', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const openingTitle = cleanText(body.openingTitle, 140);
    const applicantName = cleanText(body.applicantName, 120);
    const phone = cleanText(body.phone, 24);
    const email = cleanText(body.email, 140);
    const qualification = cleanText(body.qualification, 160);
    const experienceYears = cleanText(body.experienceYears, 40);
    const coverNote = cleanText(body.coverNote, 1200);
    if (!openingTitle || applicantName.length < 2 || !isValidPhone(phone) || !isValidEmail(email) || !qualification) {
      res.status(400).json({ error: 'Please complete role, full name, phone, email, and qualification.' });
      return;
    }
    const refId = `VVPS-JOB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO job_applications (reference_id, opening_title, applicant_name, phone, email, qualification, experience_years, cover_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(refId, openingTitle, applicantName, phone, email, qualification, experienceYears, coverNote);
    res.status(201).json({
      success: true,
      referenceId: refId,
      message: 'Your faculty/staff application has been received by Vikas Valley HR.',
    });
  });

  app.get('/api/admin/status', (_req, res) => {
    res.json({ authMode: getAuthMode() });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    if (getAuthMode() !== 'needs_setup') {
      res.status(409).json({ error: 'Administrator credentials are already configured.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Choose a staff passcode between 8 and 128 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    writeJsonFile<AdminAuthStore>(ADMIN_AUTH_FILE, {
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ token: createSessionToken(), authMode: 'claimed' });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`login:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }
    const mode = getAuthMode();
    if (mode === 'needs_setup') {
      res.status(400).json({ error: 'Staff passcode has not been set up yet.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    let valid = false;
    if (mode === 'env_configured') {
      const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
      const a = crypto.createHash('sha256').update(password).digest();
      const b = crypto.createHash('sha256').update(envPass).digest();
      valid = crypto.timingSafeEqual(a, b);
    } else {
      const stored = readJsonFile<Partial<AdminAuthStore>>(ADMIN_AUTH_FILE, {});
      if (stored.salt && stored.hash) {
        valid = verifyPassword(password, stored.salt, stored.hash);
      }
    }
    if (!valid) {
      res.status(401).json({ error: 'Invalid staff passcode.' });
      return;
    }
    res.json({ token: createSessionToken(), authMode: mode });
  });

  app.get('/api/admin/enquiries', requireAdminAuth, (_req, res) => {
    const enquiries = readJsonFile<EnquiryRecord[]>(ENQUIRIES_FILE, []);
    res.json({ enquiries });
  });

  app.put('/api/admin/cms/profile', requireAdminAuth, (req, res) => {
    const cms = readCms();
    const body = req.body as Partial<SchoolProfileCms>;
    cms.schoolProfile = {
      ...cms.schoolProfile,
      name: cleanText(body.name, 120) || cms.schoolProfile.name,
      shortName: cleanText(body.shortName, 40) || cms.schoolProfile.shortName,
      motto: cleanText(body.motto, 100) || cms.schoolProfile.motto,
      tagline: cleanText(body.tagline, 160) || cms.schoolProfile.tagline,
      foundedLabel: cleanText(body.foundedLabel, 80) || cms.schoolProfile.foundedLabel,
      affiliationBoard: cleanText(body.affiliationBoard, 120) || cms.schoolProfile.affiliationBoard,
      affiliationNumber: cleanText(body.affiliationNumber, 120) || cms.schoolProfile.affiliationNumber,
      schoolCode: cleanText(body.schoolCode, 120) || cms.schoolProfile.schoolCode,
      managingTrust: cleanText(body.managingTrust, 180) || cms.schoolProfile.managingTrust,
      principalName: cleanText(body.principalName, 120) || cms.schoolProfile.principalName,
      principalQualification: cleanText(body.principalQualification, 120) || cms.schoolProfile.principalQualification,
      principalMessage: cleanText(body.principalMessage, 1500) || cms.schoolProfile.principalMessage,
      managementMessage: cleanText(body.managementMessage, 1500) || cms.schoolProfile.managementMessage,
      campusAddress: cleanText(body.campusAddress, 300) || cms.schoolProfile.campusAddress,
      primaryPhone: cleanText(body.primaryPhone, 80) || cms.schoolProfile.primaryPhone,
      admissionsPhone: cleanText(body.admissionsPhone, 80) || cms.schoolProfile.admissionsPhone,
      primaryEmail: cleanText(body.primaryEmail, 140) || cms.schoolProfile.primaryEmail,
      admissionsEmail: cleanText(body.admissionsEmail, 140) || cms.schoolProfile.admissionsEmail,
      officeHours: cleanText(body.officeHours, 120) || cms.schoolProfile.officeHours,
      showDemoBanner: typeof body.showDemoBanner === 'boolean' ? body.showDemoBanner : cms.schoolProfile.showDemoBanner,
    };
    writeJsonFile(CMS_FILE, cms);
    logAudit({ actorName: 'Administrator', actorRole: 'admin', action: 'UPDATE_CMS_PROFILE', entityType: 'cms' });
    res.json({ schoolProfile: cms.schoolProfile });
  });

  app.put('/api/admin/cms/homepage', requireAdminAuth, (req, res) => {
    const cms = readCms();
    const body = req.body as Partial<HomepageCms>;
    cms.homepage = {
      ...cms.homepage,
      heroTitle: cleanText(body.heroTitle, 180) || cms.homepage.heroTitle,
      heroSubtitle: cleanText(body.heroSubtitle, 400) || cms.homepage.heroSubtitle,
      welcomeTitle: cleanText(body.welcomeTitle, 140) || cms.homepage.welcomeTitle,
      welcomeLead: cleanText(body.welcomeLead, 220) || cms.homepage.welcomeLead,
      welcomeBody: cleanText(body.welcomeBody, 800) || cms.homepage.welcomeBody,
      vision: cleanText(body.vision, 500) || cms.homepage.vision,
      mission: cleanText(body.mission, 500) || cms.homepage.mission,
    };
    writeJsonFile(CMS_FILE, cms);
    res.json({ homepage: cms.homepage });
  });

  app.put('/api/admin/announcement', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const cms = readCms();
    cms.announcement = {
      enabled: Boolean(body.enabled),
      label: cleanText(body.label, 40) || 'School Notice',
      text: cleanText(body.text, 220) || cms.announcement.text,
      linkLabel: cleanText(body.linkLabel, 30) || 'View Details',
      linkTo: cleanText(body.linkTo, 80).startsWith('/') ? cleanText(body.linkTo, 80) : '/admissions',
    };
    writeJsonFile(CMS_FILE, cms);
    res.json({ announcement: cms.announcement });
  });

  app.post('/api/admin/notices', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    const summary = cleanText(body.summary, 400);
    const rawBody = typeof body.body === 'string' ? body.body.trim().slice(0, 3000) : '';
    const validCategories = ['Admission', 'Governance', 'Academic', 'Compliance'];
    if (title.length < 4 || summary.length < 10) {
      res.status(400).json({ error: 'Notice title and summary are required.' });
      return;
    }
    const safeDocUrl = cleanText(body.documentUrl, 300);
    if (safeDocUrl && !safeDocUrl.startsWith('/') && !safeDocUrl.startsWith('https://')) {
      res.status(400).json({ error: 'Document URL must start with / or https://.' });
      return;
    }
    const newNotice: NoticeItem = {
      id: `vvps-notice-${crypto.randomBytes(4).toString('hex')}`,
      title,
      date: cleanText(body.date, 40) || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      category: validCategories.includes(String(body.category)) ? (body.category as NoticeItem['category']) : 'Academic',
      pinned: Boolean(body.pinned),
      isNew: Boolean(body.isNew ?? true),
      summary,
      body: rawBody ? rawBody.split(/\n+/).map((p) => p.trim()).filter(Boolean) : [summary],
      documentUrl: safeDocUrl || undefined,
      documentLabel: cleanText(body.documentLabel, 60) || (safeDocUrl ? 'View Attached Document' : undefined),
    };
    const cms = readCms();
    cms.notices.unshift(newNotice);
    writeJsonFile(CMS_FILE, cms);
    res.status(201).json({ notice: newNotice });
  });

  app.delete('/api/admin/notices/:id', requireAdminAuth, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const cms = readCms();
    cms.notices = cms.notices.filter((n) => n.id !== id);
    writeJsonFile(CMS_FILE, cms);
    res.json({ deleted: id });
  });

  app.post('/api/admin/cms/events', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 160);
    const date = cleanText(body.date, 40);
    const time = cleanText(body.time, 60) || '09:00 AM';
    const venue = cleanText(body.venue, 120) || 'School Campus';
    const description = cleanText(body.description, 400);
    const validCats = ['Academic', 'Cultural', 'Sports', 'Parent Interaction'];
    if (!title || !date) {
      res.status(400).json({ error: 'Event title and date are required.' });
      return;
    }
    const cms = readCms();
    const item: EventItem = {
      id: `ev-${crypto.randomBytes(4).toString('hex')}`,
      title,
      date,
      time,
      venue,
      category: validCats.includes(String(body.category)) ? (body.category as EventItem['category']) : 'Academic',
      description,
    };
    cms.events.unshift(item);
    writeJsonFile(CMS_FILE, cms);
    res.status(201).json({ event: item });
  });

  app.delete('/api/admin/cms/events/:id', requireAdminAuth, (req, res) => {
    const cms = readCms();
    cms.events = cms.events.filter((e) => e.id !== req.params.id);
    writeJsonFile(CMS_FILE, cms);
    res.json({ success: true });
  });

  app.post('/api/admin/cms/gallery', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const src = cleanText(body.src, 300);
    const caption = cleanText(body.caption, 200);
    const alt = cleanText(body.alt, 200) || caption;
    const category = (body.category as GalleryItem['category']) || 'Campus';
    if (!src.startsWith('/') || !caption) {
      res.status(400).json({ error: 'Valid local image path (starting with /) and caption are required.' });
      return;
    }
    const cms = readCms();
    const item: GalleryItem = {
      id: `gal-${crypto.randomBytes(4).toString('hex')}`,
      src,
      alt,
      category,
      caption,
      featured: true,
    };
    cms.gallery.unshift(item);
    writeJsonFile(CMS_FILE, cms);
    res.status(201).json({ item });
  });

  app.delete('/api/admin/cms/gallery/:id', requireAdminAuth, (req, res) => {
    const cms = readCms();
    cms.gallery = cms.gallery.filter((g) => g.id !== req.params.id);
    writeJsonFile(CMS_FILE, cms);
    res.json({ success: true });
  });

  app.post('/api/admin/cms/careers', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 140);
    const department = cleanText(body.department, 100);
    const qualification = cleanText(body.qualification, 200);
    const summary = cleanText(body.summary, 400);
    if (!title || !department || !qualification) {
      res.status(400).json({ error: 'Role title, department, and qualification are required.' });
      return;
    }
    const cms = readCms();
    const item: CareerOpening = {
      id: `car-${crypto.randomBytes(4).toString('hex')}`,
      title,
      department,
      type: body.type === 'Part-Time' || body.type === 'Visiting' ? body.type : 'Full-Time',
      qualification,
      summary,
      isActive: true,
    };
    cms.careers.unshift(item);
    writeJsonFile(CMS_FILE, cms);
    res.status(201).json({ opening: item });
  });

  app.delete('/api/admin/cms/careers/:id', requireAdminAuth, (req, res) => {
    const cms = readCms();
    cms.careers = cms.careers.filter((c) => c.id !== req.params.id);
    writeJsonFile(CMS_FILE, cms);
    res.json({ success: true });
  });

  app.post('/api/admin/testimonials', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const authorName = cleanText(body.authorName, 100);
    const role = cleanText(body.role, 100);
    const quote = cleanText(body.quote, 500);
    if (authorName.length < 2 || role.length < 2 || quote.length < 15) {
      res.status(400).json({ error: 'Author name, role, and quote are required.' });
      return;
    }
    const cms = readCms();
    const item: TestimonialItem = {
      id: `test-${crypto.randomBytes(4).toString('hex')}`,
      authorName,
      role,
      quote,
      verifiedDate: new Date().toISOString().slice(0, 10),
      isDemo: false,
    };
    cms.testimonials.unshift(item);
    writeJsonFile(CMS_FILE, cms);
    res.status(201).json({ testimonial: item });
  });

  app.delete('/api/admin/testimonials/:id', requireAdminAuth, (req, res) => {
    const id = cleanText(req.params.id, 80);
    const cms = readCms();
    cms.testimonials = cms.testimonials.filter((t) => t.id !== id);
    writeJsonFile(CMS_FILE, cms);
    res.json({ deleted: id });
  });

  app.use('/api/erp', createErpRouter());

  return app;
}
