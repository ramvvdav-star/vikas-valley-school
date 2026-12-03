import { computeGrade, db, hashPassword } from './db.ts';
import { generateOptimizedTimetable } from './timetableGenerator.ts';

export function seedDemoEcosystem(params: { adminUserId: number; demoPassword: string }): {
  createdTeachers: number;
  createdStudents: number;
  createdParents: number;
  demoCredentials: { role: string; username: string; password: string; note: string }[];
} {
  const existingDemo = db.prepare("SELECT id FROM users WHERE username = 'vvps.teacher1'").get();
  const { salt, hash } = hashPassword(params.demoPassword);

  const currentYear = db.prepare('SELECT id FROM academic_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const ayId = currentYear.id;
  const classes = db.prepare('SELECT id, name, section FROM classes WHERE academic_year_id = ?').all(ayId) as {
    id: number;
    name: string;
    section: string;
  }[];
  const subjects = db.prepare('SELECT id, code FROM subjects').all() as { id: number; code: string }[];
  const subByCode = new Map(subjects.map((s) => [s.code, s.id]));

  const classX = classes.find((c) => c.name === 'Class X') || classes[0];
  const classVIII = classes.find((c) => c.name === 'Class VIII') || classes[1] || classes[0];
  const classV = classes.find((c) => c.name === 'Class V') || classes[2] || classes[0];

  let createdTeachers = 0;
  let createdStudents = 0;
  let createdParents = 0;

  if (!existingDemo) {
    const teacherSpecs = [
      {
        username: 'vvps.teacher1',
        fullName: 'Dr. Meera Deshmukh (Demo Faculty)',
        code: 'VVPS-FAC-101',
        designation: 'Senior Mathematics Educator',
        qualification: 'M.Sc. Mathematics, Ph.D., B.Ed.',
        email: 'meera.demo@vikasvalleypublicschool.edu.in',
        phone: '+91 90000 11001',
        classId: classX.id,
        subjectCodes: ['MATH', 'COMP'],
        isClassTeacher: true,
      },
      {
        username: 'vvps.teacher2',
        fullName: 'Mr. Raghavendra Nair (Demo Faculty)',
        code: 'VVPS-FAC-102',
        designation: 'Science & Laboratory Coordinator',
        qualification: 'M.Sc. Physics, B.Ed.',
        email: 'raghav.demo@vikasvalleypublicschool.edu.in',
        phone: '+91 90000 11002',
        classId: classVIII.id,
        subjectCodes: ['SCI', 'EVS'],
        isClassTeacher: true,
      },
      {
        username: 'vvps.teacher3',
        fullName: 'Ms. Ananya Sen (Demo Faculty)',
        code: 'VVPS-FAC-103',
        designation: 'Humanities & Languages Educator',
        qualification: 'M.A. English Literature, B.Ed.',
        email: 'ananya.demo@vikasvalleypublicschool.edu.in',
        phone: '+91 90000 11003',
        classId: classV.id,
        subjectCodes: ['ENG', 'SST', 'HIN'],
        isClassTeacher: true,
      },
    ];

    const teacherIds: number[] = [];
    for (const t of teacherSpecs) {
      const uInfo = db
        .prepare(
          "INSERT INTO users (username, full_name, role, email, phone, password_salt, password_hash) VALUES (?, ?, 'teacher', ?, ?, ?, ?)"
        )
        .run(t.username, t.fullName, t.email, t.phone, salt, hash);
      const tUserId = Number(uInfo.lastInsertRowid);
      teacherIds.push(tUserId);
      db.prepare(
        'INSERT INTO teacher_profiles (user_id, employee_code, designation, qualification) VALUES (?, ?, ?, ?)'
      ).run(tUserId, t.code, t.designation, t.qualification);

      if (t.isClassTeacher) {
        db.prepare('UPDATE classes SET class_teacher_user_id = ? WHERE id = ?').run(tUserId, t.classId);
      }

      // Assign across target classes so timetable generator has multi-teacher coverage
      for (const cls of [classX, classVIII, classV]) {
        for (const sc of t.subjectCodes) {
          const sId = subByCode.get(sc);
          if (sId) {
            db.prepare(
              'INSERT OR IGNORE INTO teacher_assignments (teacher_user_id, class_id, subject_id, academic_year_id) VALUES (?, ?, ?, ?)'
            ).run(tUserId, cls.id, sId, ayId);
          }
        }
      }
      createdTeachers++;
    }

    // Seed weekly requirements for Class X, VIII, V
    const reqPairs: [string, number, number][] = [
      ['ENG', 5, teacherIds[2]],
      ['MATH', 6, teacherIds[0]],
      ['SCI', 5, teacherIds[1]],
      ['SST', 4, teacherIds[2]],
      ['HIN', 4, teacherIds[2]],
      ['COMP', 3, teacherIds[0]],
    ];
    for (const cls of [classX, classVIII, classV]) {
      for (const [code, periods, tId] of reqPairs) {
        const sId = subByCode.get(code);
        if (sId) {
          db.prepare(
            'INSERT OR IGNORE INTO class_subject_requirements (class_id, subject_id, academic_year_id, periods_per_week, preferred_teacher_user_id) VALUES (?, ?, ?, ?, ?)'
          ).run(cls.id, sId, ayId, periods, tId);
        }
      }
    }

    // Create Demo Students
    const studentSpecs = [
      {
        username: 'VVPS-2026-101',
        fullName: 'Aarav Kulkarni (Demo Student)',
        admNo: 'VVPS-2026-101',
        rollNo: '01',
        classId: classX.id,
        guardian: 'Mr. Vikram Kulkarni',
        phone: '+91 90000 22001',
      },
      {
        username: 'VVPS-2026-102',
        fullName: 'Diya Sharma (Demo Student)',
        admNo: 'VVPS-2026-102',
        rollNo: '02',
        classId: classX.id,
        guardian: 'Mrs. Kavita Sharma',
        phone: '+91 90000 22002',
      },
      {
        username: 'VVPS-2026-103',
        fullName: 'Kabir Verma (Demo Student)',
        admNo: 'VVPS-2026-103',
        rollNo: '01',
        classId: classVIII.id,
        guardian: 'Mr. Vikram Kulkarni',
        phone: '+91 90000 22001',
      },
    ];

    const studentIds: number[] = [];
    for (const s of studentSpecs) {
      const uInfo = db
        .prepare(
          "INSERT INTO users (username, full_name, role, phone, password_salt, password_hash) VALUES (?, ?, 'student', ?, ?, ?)"
        )
        .run(s.username, s.fullName, s.phone, salt, hash);
      const stId = Number(uInfo.lastInsertRowid);
      studentIds.push(stId);
      db.prepare(
        'INSERT INTO student_profiles (user_id, admission_no, roll_no, class_id, academic_year_id, dob, guardian_name, guardian_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(stId, s.admNo, s.rollNo, s.classId, ayId, '2011-08-14', s.guardian, s.phone);
      createdStudents++;
    }

    // Create Demo Parent linked to 2 children (Aarav & Kabir)
    const pInfo = db
      .prepare(
        "INSERT INTO users (username, full_name, role, email, phone, password_salt, password_hash) VALUES ('vvps.parent1', 'Mr. Vikram Kulkarni (Demo Parent)', 'parent', 'vikram.demo@example.com', '+91 90000 22001', ?, ?)"
      )
      .run(salt, hash);
    const parentId = Number(pInfo.lastInsertRowid);
    db.prepare(
      "INSERT INTO parent_profiles (user_id, relationship, occupation, phone, email, address) VALUES (?, 'Father', 'Civil Engineer (Demo Profile)', '+91 90000 22001', 'vikram.demo@example.com', 'Demo Residential Sector — Editable')"
    ).run(parentId);
    db.prepare('INSERT INTO parent_student_links (parent_user_id, student_user_id, relationship, is_primary) VALUES (?, ?, ?, 1)').run(
      parentId,
      studentIds[0],
      'Father'
    );
    db.prepare('INSERT INTO parent_student_links (parent_user_id, student_user_id, relationship, is_primary) VALUES (?, ?, ?, 1)').run(
      parentId,
      studentIds[2],
      'Father'
    );
    createdParents++;

    // Generate Timetable automatically
    generateOptimizedTimetable({
      academicYearId: ayId,
      classIds: [classX.id, classVIII.id, classV.id],
      publishImmediately: true,
    });

    // Seed Attendance for last 10 days
    const today = new Date();
    for (let d = 1; d <= 10; d++) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - d);
      if (dt.getDay() === 0) continue;
      const iso = dt.toISOString().slice(0, 10);
      db.prepare(
        'INSERT OR IGNORE INTO attendance_records (student_user_id, class_id, academic_year_id, date, status, remarks, marked_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(studentIds[0], classX.id, ayId, iso, d === 4 ? 'late' : 'present', d === 4 ? 'Bus delay' : '', teacherIds[0]);
      db.prepare(
        'INSERT OR IGNORE INTO attendance_records (student_user_id, class_id, academic_year_id, date, status, remarks, marked_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(studentIds[1], classX.id, ayId, iso, d === 6 ? 'absent' : 'present', '', teacherIds[0]);
      db.prepare(
        'INSERT OR IGNORE INTO attendance_records (student_user_id, class_id, academic_year_id, date, status, remarks, marked_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(studentIds[2], classVIII.id, ayId, iso, 'present', '', teacherIds[1]);
    }

    // Seed Homework & Lesson Plans
    const mathId = subByCode.get('MATH')!;
    const sciId = subByCode.get('SCI')!;
    const engId = subByCode.get('ENG')!;
    const futureDate = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

    db.prepare(
      'INSERT INTO homework (class_id, subject_id, teacher_user_id, academic_year_id, title, instructions, due_date, allow_submission) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    ).run(
      classX.id,
      mathId,
      teacherIds[0],
      ayId,
      'Quadratic Equations — Practice Set 4.2',
      'Solve problems 1 through 10 showing discriminant analysis and root verification.',
      futureDate
    );
    db.prepare(
      'INSERT INTO homework (class_id, subject_id, teacher_user_id, academic_year_id, title, instructions, due_date, allow_submission) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    ).run(
      classVIII.id,
      sciId,
      teacherIds[1],
      ayId,
      'Cell Structure Observation Worksheet',
      'Draw and label plant vs animal cell organelles based on lab microscopy session.',
      futureDate
    );

    db.prepare(
      "INSERT INTO lesson_plans (teacher_user_id, class_id, subject_id, academic_year_id, unit_title, objectives, planned_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 'in_progress', ?)"
    ).run(
      teacherIds[0],
      classX.id,
      mathId,
      ayId,
      'Unit 4: Quadratic Functions & Modeling',
      'Derive quadratic formula, interpret graphical parabolas, and solve real-world optimization problems.',
      today.toISOString().slice(0, 10),
      'Smart board Desmos demonstration prepared'
    );

    // Seed Exam & Published Results
    const exInfo = db
      .prepare(
        'INSERT INTO examinations (name, academic_year_id, start_date, end_date, results_published, created_by_user_id) VALUES (?, ?, ?, ?, 1, ?)'
      )
      .run('Mid-Term Assessment 2026 (Demo)', ayId, '2026-09-14', '2026-09-25', params.adminUserId);
    const examId = Number(exInfo.lastInsertRowid);

    const marksData: [number, number, number, string][] = [
      [studentIds[0], engId, 88, 'Strong analytical essay writing'],
      [studentIds[0], mathId, 94, 'Consistent problem solving'],
      [studentIds[0], sciId, 91, 'Excellent lab documentation'],
      [studentIds[1], engId, 92, 'Articulate expression'],
      [studentIds[1], mathId, 89, 'Very good conceptual clarity'],
      [studentIds[2], engId, 84, 'Active class participant'],
      [studentIds[2], sciId, 87, 'Inquisitive approach in lab'],
    ];
    for (const [stId, subId, m, remark] of marksData) {
      db.prepare(
        'INSERT INTO exam_marks (exam_id, student_user_id, subject_id, marks_obtained, max_marks, grade, teacher_remark, entered_by_user_id) VALUES (?, ?, ?, ?, 100, ?, ?, ?)'
      ).run(examId, stId, subId, m, computeGrade(m, 100), remark, teacherIds[0]);
    }

    // Seed Fee Structure & Fee Account
    db.prepare(
      'INSERT OR IGNORE INTO fee_structures (class_id, academic_year_id, tuition_annual, activity_fee, exam_fee, admission_fee, notes) VALUES (?, ?, 48000, 6000, 3000, 10000, ?)'
    ).run(classX.id, ayId, 'Demonstration fee structure — editable in Admin ERP');
    const feeAcc = db
      .prepare(
        'INSERT INTO fee_accounts (student_user_id, academic_year_id, annual_fee_amount, due_date, notes, updated_by_user_id) VALUES (?, ?, 57000, ?, ?, ?)'
      )
      .run(studentIds[0], ayId, '2026-10-15', 'Annual composite fee (Demo Ledger)', params.adminUserId);
    db.prepare(
      "INSERT INTO fee_payments (fee_account_id, amount_paid, payment_mode, receipt_no, paid_on, recorded_by_user_id) VALUES (?, 30000, 'Online Transfer (Demo)', 'VVPS-REC-2026-001', '2026-04-12', ?)"
    ).run(Number(feeAcc.lastInsertRowid), params.adminUserId);

    // Seed Transport Routes & Library Books
    const routeInfo = db
      .prepare(
        "INSERT OR IGNORE INTO transport_routes (route_code, route_name, vehicle_no, driver_name, driver_phone, attendant_name, stops_summary, departure_time, monthly_fee) VALUES ('R-01', 'Valley Green Corridor (Demo Route)', 'DL-1P-DEMO-01', 'Mr. Suresh Yadav (Demo)', '+91 90000 33001', 'Ms. Sunita Devi', 'Sector 4 Gate · Central Park · Valley Square · School Campus', '07:10', 2200)"
      )
      .run();
    const routeId =
      Number(routeInfo.lastInsertRowid) ||
      (db.prepare("SELECT id FROM transport_routes WHERE route_code = 'R-01'").get() as { id: number }).id;
    db.prepare('INSERT OR IGNORE INTO transport_assignments (student_user_id, route_id, pickup_stop) VALUES (?, ?, ?)').run(
      studentIds[0],
      routeId,
      'Central Park Stop'
    );

    db.prepare(
      "INSERT INTO library_books (isbn, title, author, category, shelf_code, total_copies, available_copies) VALUES ('978-0143451234', 'Wings of Fire: An Autobiography', 'A.P.J. Abdul Kalam', 'Biography', 'B-04', 6, 5), ('978-8172234980', 'The Discovery of India', 'Jawaharlal Nehru', 'History', 'H-02', 4, 4), ('978-0198099123', 'Concepts of Physics Vol. 1', 'H.C. Verma', 'Science', 'S-11', 8, 8)"
    ).run();

    // Seed Calendar Events & Portal Notices
    db.prepare(
      "INSERT INTO calendar_events (title, event_date, end_date, category, description, academic_year_id, created_by_user_id) VALUES ('Annual Science & Robotics Exhibition (Demo)', '2026-12-18', '2026-12-18', 'School Event', 'Student showcase of STEM prototypes and environmental valley models.', ?, ?), ('Parent-Teacher Interaction Day (Demo)', '2026-12-22', '2026-12-22', 'PTM', 'One-on-one mid-term progress review with class teachers.', ?, ?)"
    ).run(ayId, params.adminUserId, ayId, params.adminUserId);

    db.prepare(
      "INSERT INTO notices (title, category, audience, body, created_by_user_id) VALUES ('Winter Uniform & Morning Assembly Schedule (Demo Notice)', 'General', 'all', 'Students are requested to transition to full winter uniform from the first week of December. Morning assembly begins at 08:00 AM sharp.', ?)"
    ).run(params.adminUserId);
  }

  return {
    createdTeachers,
    createdStudents,
    createdParents,
    demoCredentials: [
      { role: 'Teacher', username: 'vvps.teacher1', password: params.demoPassword, note: 'Dr. Meera Deshmukh (Class X Teacher)' },
      { role: 'Student', username: 'VVPS-2026-101', password: params.demoPassword, note: 'Aarav Kulkarni (Class X A)' },
      { role: 'Parent', username: 'vvps.parent1', password: params.demoPassword, note: 'Mr. Vikram Kulkarni (2 Linked Children)' },
    ],
  };
}
