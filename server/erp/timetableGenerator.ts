import { db } from './db.ts';

export interface BreakConfig {
  afterPeriod: number;
  label: string;
  durationMin: number;
}

export interface TimetableSettingsRow {
  periodsPerDay: number;
  workingDays: number;
  schoolStartTime: string;
  periodDurationMin: number;
  breaks: BreakConfig[];
}

export interface TimetableConflict {
  type: 'teacher_collision' | 'teacher_unavailable' | 'quota_mismatch';
  severity: 'error' | 'warning';
  message: string;
  dayOfWeek?: number;
  periodNo?: number;
  classId?: number;
  teacherUserId?: number;
}

export interface GenerationReport {
  generatedCount: number;
  requestedPeriods: number;
  placedPeriods: number;
  unplaced: { classId: number; className: string; subjectId: number; subjectName: string; remaining: number; reason: string }[];
  conflicts: TimetableConflict[];
  periodTimes: { periodNo: number; startTime: string; endTime: string; breakAfter?: BreakConfig }[];
}

function addMinutes(hhmm: string, mins: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = (Number(hStr) || 8) * 60 + (Number(mStr) || 0) + mins;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTimetableSettings(academicYearId: number): TimetableSettingsRow {
  const row = db
    .prepare('SELECT periods_per_day, working_days, school_start_time, period_duration_min, breaks_json FROM timetable_settings WHERE academic_year_id = ?')
    .get(academicYearId) as
    | {
        periods_per_day: number;
        working_days: number;
        school_start_time: string;
        period_duration_min: number;
        breaks_json: string;
      }
    | undefined;

  let breaks: BreakConfig[] = [{ afterPeriod: 4, label: 'Lunch Break', durationMin: 30 }];
  if (row?.breaks_json) {
    try {
      const parsed = JSON.parse(row.breaks_json);
      if (Array.isArray(parsed)) breaks = parsed;
    } catch {
      // keep default
    }
  }

  return {
    periodsPerDay: row?.periods_per_day || 8,
    workingDays: row?.working_days || 6,
    schoolStartTime: row?.school_start_time || '08:00',
    periodDurationMin: row?.period_duration_min || 40,
    breaks,
  };
}

export function computePeriodSchedule(settings: TimetableSettingsRow) {
  const result: { periodNo: number; startTime: string; endTime: string; breakAfter?: BreakConfig }[] = [];
  let cursor = settings.schoolStartTime;
  for (let p = 1; p <= settings.periodsPerDay; p++) {
    const startTime = cursor;
    const endTime = addMinutes(startTime, settings.periodDurationMin);
    const brk = settings.breaks.find((b) => Number(b.afterPeriod) === p);
    result.push({ periodNo: p, startTime, endTime, breakAfter: brk });
    cursor = brk ? addMinutes(endTime, Number(brk.durationMin) || 20) : endTime;
  }
  return result;
}

export function validateTimetableConflicts(academicYearId: number): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  const entries = db
    .prepare(
      `SELECT te.class_id, te.day_of_week, te.period_no, te.subject_id, te.teacher_user_id,
              c.name as className, c.section, s.name as subjectName, u.full_name as teacherName
       FROM timetable_entries te
       JOIN classes c ON c.id = te.class_id
       JOIN subjects s ON s.id = te.subject_id
       LEFT JOIN users u ON u.id = te.teacher_user_id
       WHERE te.academic_year_id = ?`
    )
    .all(academicYearId) as {
    class_id: number;
    day_of_week: number;
    period_no: number;
    subject_id: number;
    teacher_user_id: number | null;
    className: string;
    section: string;
    subjectName: string;
    teacherName: string | null;
  }[];

  // 1. Check teacher double-booking
  const teacherSlotMap = new Map<string, typeof entries>();
  for (const e of entries) {
    if (!e.teacher_user_id) continue;
    const key = `${e.teacher_user_id}:${e.day_of_week}:${e.period_no}`;
    const arr = teacherSlotMap.get(key) || [];
    arr.push(e);
    teacherSlotMap.set(key, arr);
  }
  for (const [, list] of teacherSlotMap) {
    if (list.length > 1) {
      const classes = list.map((x) => `${x.className} ${x.section}`).join(' & ');
      conflicts.push({
        type: 'teacher_collision',
        severity: 'error',
        message: `${list[0].teacherName || 'Teacher'} is scheduled in multiple classes (${classes}) on Day ${list[0].day_of_week}, Period ${list[0].period_no}.`,
        dayOfWeek: list[0].day_of_week,
        periodNo: list[0].period_no,
        teacherUserId: list[0].teacher_user_id || undefined,
      });
    }
  }

  // 2. Check teacher unavailability
  const unavailRows = db
    .prepare('SELECT teacher_user_id, day_of_week, period_no FROM teacher_availability WHERE is_available = 0')
    .all() as { teacher_user_id: number; day_of_week: number; period_no: number }[];
  const unavailSet = new Set(unavailRows.map((r) => `${r.teacher_user_id}:${r.day_of_week}:${r.period_no}`));
  for (const e of entries) {
    if (e.teacher_user_id && unavailSet.has(`${e.teacher_user_id}:${e.day_of_week}:${e.period_no}`)) {
      conflicts.push({
        type: 'teacher_unavailable',
        severity: 'warning',
        message: `${e.teacherName || 'Teacher'} is marked unavailable on Day ${e.day_of_week}, Period ${e.period_no} (${e.className} ${e.section}).`,
        dayOfWeek: e.day_of_week,
        periodNo: e.period_no,
        classId: e.class_id,
        teacherUserId: e.teacher_user_id,
      });
    }
  }

  // 3. Check weekly subject quota mismatches for classes that have requirements configured
  const reqs = db
    .prepare(
      `SELECT r.class_id, r.subject_id, r.periods_per_week, c.name as className, c.section, s.name as subjectName
       FROM class_subject_requirements r
       JOIN classes c ON c.id = r.class_id
       JOIN subjects s ON s.id = r.subject_id
       WHERE r.academic_year_id = ?`
    )
    .all(academicYearId) as {
    class_id: number;
    subject_id: number;
    periods_per_week: number;
    className: string;
    section: string;
    subjectName: string;
  }[];

  for (const req of reqs) {
    const actual = entries.filter((e) => e.class_id === req.class_id && e.subject_id === req.subject_id).length;
    if (actual !== req.periods_per_week) {
      conflicts.push({
        type: 'quota_mismatch',
        severity: 'warning',
        message: `${req.className} ${req.section} — ${req.subjectName}: scheduled ${actual} of ${req.periods_per_week} required weekly periods.`,
        classId: req.class_id,
      });
    }
  }

  return conflicts;
}

export function generateOptimizedTimetable(params: {
  academicYearId: number;
  classIds: number[];
  publishImmediately?: boolean;
}): GenerationReport {
  const settings = getTimetableSettings(params.academicYearId);
  const periodTimes = computePeriodSchedule(settings);

  const targetClassSet = new Set(params.classIds);
  const classes = db
    .prepare('SELECT id, name, section FROM classes WHERE academic_year_id = ?')
    .all(params.academicYearId) as { id: number; name: string; section: string }[];
  const selectedClasses = classes.filter((c) => targetClassSet.has(c.id));

  // Teacher availability map (blocked slots)
  const unavailRows = db
    .prepare('SELECT teacher_user_id, day_of_week, period_no FROM teacher_availability WHERE is_available = 0')
    .all() as { teacher_user_id: number; day_of_week: number; period_no: number }[];
  const teacherBlocked = new Set(unavailRows.map((r) => `${r.teacher_user_id}:${r.day_of_week}:${r.period_no}`));

  // Teacher assignments for fallback matching
  const assignments = db
    .prepare(
      `SELECT ta.teacher_user_id, ta.class_id, ta.subject_id
       FROM teacher_assignments ta
       JOIN users u ON u.id = ta.teacher_user_id
       WHERE ta.academic_year_id = ? AND u.is_active = 1`
    )
    .all(params.academicYearId) as { teacher_user_id: number; class_id: number; subject_id: number }[];

  // Preserve teacher occupancy from classes NOT being regenerated
  const teacherBusy = new Set<string>();
  const existingOtherEntries = db
    .prepare('SELECT class_id, day_of_week, period_no, teacher_user_id FROM timetable_entries WHERE academic_year_id = ?')
    .all(params.academicYearId) as {
    class_id: number;
    day_of_week: number;
    period_no: number;
    teacher_user_id: number | null;
  }[];
  for (const e of existingOtherEntries) {
    if (!targetClassSet.has(e.class_id) && e.teacher_user_id) {
      teacherBusy.add(`${e.teacher_user_id}:${e.day_of_week}:${e.period_no}`);
    }
  }

  const subjects = db.prepare('SELECT id, name FROM subjects').all() as { id: number; name: string }[];
  const subjectNameById = new Map(subjects.map((s) => [s.id, s.name]));

  // Build requirements list per selected class
  interface RequirementTask {
    classId: number;
    className: string;
    subjectId: number;
    subjectName: string;
    teacherUserId: number | null;
    periodsPerWeek: number;
  }

  const tasks: RequirementTask[] = [];
  for (const cls of selectedClasses) {
    const configuredReqs = db
      .prepare(
        `SELECT subject_id, periods_per_week, preferred_teacher_user_id
         FROM class_subject_requirements
         WHERE class_id = ? AND academic_year_id = ?`
      )
      .all(cls.id, params.academicYearId) as {
      subject_id: number;
      periods_per_week: number;
      preferred_teacher_user_id: number | null;
    }[];

    if (configuredReqs.length > 0) {
      for (const req of configuredReqs) {
        const assignedTeacher =
          req.preferred_teacher_user_id ||
          assignments.find((a) => a.class_id === cls.id && a.subject_id === req.subject_id)?.teacher_user_id ||
          null;
        tasks.push({
          classId: cls.id,
          className: `${cls.name} ${cls.section}`,
          subjectId: req.subject_id,
          subjectName: subjectNameById.get(req.subject_id) || 'Subject',
          teacherUserId: assignedTeacher,
          periodsPerWeek: req.periods_per_week,
        });
      }
    } else {
      // Derive from teacher assignments for this class, or balanced core curriculum
      const classAssigns = assignments.filter((a) => a.class_id === cls.id);
      if (classAssigns.length > 0) {
        const totalSlots = settings.workingDays * settings.periodsPerDay;
        const perSubj = Math.max(2, Math.min(6, Math.floor(totalSlots / classAssigns.length)));
        for (const a of classAssigns) {
          tasks.push({
            classId: cls.id,
            className: `${cls.name} ${cls.section}`,
            subjectId: a.subject_id,
            subjectName: subjectNameById.get(a.subject_id) || 'Subject',
            teacherUserId: a.teacher_user_id,
            periodsPerWeek: perSubj,
          });
        }
      } else {
        // Fallback standard subjects if no assignments exist yet
        const core = subjects.slice(0, Math.min(6, subjects.length));
        for (const sub of core) {
          tasks.push({
            classId: cls.id,
            className: `${cls.name} ${cls.section}`,
            subjectId: sub.id,
            subjectName: sub.name,
            teacherUserId: null,
            periodsPerWeek: 4,
          });
        }
      }
    }
  }

  // Sort hardest-to-place tasks first (tasks with a specific teacher & higher frequency)
  tasks.sort((a, b) => {
    const aHasTeacher = a.teacherUserId ? 1 : 0;
    const bHasTeacher = b.teacherUserId ? 1 : 0;
    if (aHasTeacher !== bHasTeacher) return bHasTeacher - aHasTeacher;
    return b.periodsPerWeek - a.periodsPerWeek;
  });

  const classBusy = new Set<string>();
  const classDaySubjects = new Map<string, number[]>(); // `${classId}:${day}` -> subjectIds by period
  const generatedRows: {
    classId: number;
    dayOfWeek: number;
    periodNo: number;
    startTime: string;
    endTime: string;
    subjectId: number;
    teacherUserId: number | null;
    room: string;
  }[] = [];

  const unplaced: GenerationReport['unplaced'] = [];
  let requestedPeriods = 0;
  let placedPeriods = 0;

  for (const task of tasks) {
    requestedPeriods += task.periodsPerWeek;
    let remaining = task.periodsPerWeek;

    // Candidate slots scored by quality:
    // +100 if subject not yet on that day (spread across week)
    // +40 if not consecutive with same subject
    // -15 * daySubjectCount to balance load across days
    while (remaining > 0) {
      let bestSlot: { day: number; period: number; score: number } | null = null;

      for (let day = 1; day <= settings.workingDays; day++) {
        const dayKey = `${task.classId}:${day}`;
        const existingOnDay = classDaySubjects.get(dayKey) || [];
        const sameSubjCountOnDay = existingOnDay.filter((s) => s === task.subjectId).length;

        for (let period = 1; period <= settings.periodsPerDay; period++) {
          if (classBusy.has(`${task.classId}:${day}:${period}`)) continue;
          if (task.teacherUserId) {
            if (teacherBlocked.has(`${task.teacherUserId}:${day}:${period}`)) continue;
            if (teacherBusy.has(`${task.teacherUserId}:${day}:${period}`)) continue;
          }

          let score = 0;
          if (sameSubjCountOnDay === 0) score += 100;
          else score -= sameSubjCountOnDay * 45;

          const prevMatch = generatedRows.some(
            (r) => r.classId === task.classId && r.dayOfWeek === day && r.periodNo === period - 1 && r.subjectId === task.subjectId
          );
          const nextMatch = generatedRows.some(
            (r) => r.classId === task.classId && r.dayOfWeek === day && r.periodNo === period + 1 && r.subjectId === task.subjectId
          );
          if (!prevMatch && !nextMatch) score += 40;
          else score -= 35;

          // Prefer balancing classes evenly across periods & days
          score -= existingOnDay.length * 6;
          score -= period * 0.5;

          if (!bestSlot || score > bestSlot.score) {
            bestSlot = { day, period, score };
          }
        }
      }

      if (!bestSlot) {
        unplaced.push({
          classId: task.classId,
          className: task.className,
          subjectId: task.subjectId,
          subjectName: task.subjectName,
          remaining,
          reason: task.teacherUserId
            ? 'Teacher availability or simultaneous class conflict prevented placing remaining periods.'
            : 'Insufficient free periods remaining in the weekly class grid.',
        });
        break;
      }

      const pInfo = periodTimes.find((pt) => pt.periodNo === bestSlot!.period) || {
        startTime: '08:00',
        endTime: '08:40',
      };

      classBusy.add(`${task.classId}:${bestSlot.day}:${bestSlot.period}`);
      if (task.teacherUserId) {
        teacherBusy.add(`${task.teacherUserId}:${bestSlot.day}:${bestSlot.period}`);
      }
      const dayKey = `${task.classId}:${bestSlot.day}`;
      const list = classDaySubjects.get(dayKey) || [];
      list.push(task.subjectId);
      classDaySubjects.set(dayKey, list);

      generatedRows.push({
        classId: task.classId,
        dayOfWeek: bestSlot.day,
        periodNo: bestSlot.period,
        startTime: pInfo.startTime,
        endTime: pInfo.endTime,
        subjectId: task.subjectId,
        teacherUserId: task.teacherUserId,
        room: `Room ${100 + task.classId}`,
      });

      remaining -= 1;
      placedPeriods += 1;
    }
  }

  // Persist generated entries inside a transaction
  db.exec('BEGIN');
  try {
    const delStmt = db.prepare('DELETE FROM timetable_entries WHERE class_id = ? AND academic_year_id = ?');
    for (const clsId of params.classIds) {
      delStmt.run(clsId, params.academicYearId);
    }

    const insStmt = db.prepare(
      `INSERT INTO timetable_entries
       (class_id, academic_year_id, day_of_week, period_no, start_time, end_time, subject_id, teacher_user_id, room, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const pubFlag = params.publishImmediately ? 1 : 0;
    for (const r of generatedRows) {
      insStmt.run(
        r.classId,
        params.academicYearId,
        r.dayOfWeek,
        r.periodNo,
        r.startTime,
        r.endTime,
        r.subjectId,
        r.teacherUserId,
        r.room,
        pubFlag
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const conflicts = validateTimetableConflicts(params.academicYearId);
  return {
    generatedCount: generatedRows.length,
    requestedPeriods,
    placedPeriods,
    unplaced,
    conflicts,
    periodTimes,
  };
}
