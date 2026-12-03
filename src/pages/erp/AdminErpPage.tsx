import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Bus,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AdminAdmissionsCareersPanel,
  AdminFeesAndReportsPanel,
  AdminPublicCmsAndGovernancePanel,
  AdminTransportLibraryPanel,
} from '../../components/erp/AdminOpsModules';
import { AdminTimetableModule } from '../../components/erp/AdminTimetableModule';
import { PortalNavItem, PortalShell } from '../../components/erp/PortalShell';
import { CalendarPanel, NoticesPanel, NotificationsPanel, StatusBadge } from '../../components/erp/SharedWidgets';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { usePageMeta } from '../../hooks/usePageMeta';

export default function AdminErpPage() {
  const { user, catalog, erpFetch, unreadNotifications } = useErpAuth();
  const { schoolProfile } = useSiteData();
  usePageMeta({
    title: `Admin ERP Portal | ${schoolProfile.name}`,
    description: `Administration console for ${schoolProfile.name}.`,
  });

  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 5000);
  }, []);

  const [overview, setOverview] = useState<{
    stats: {
      totalStudents: number;
      totalTeachers: number;
      totalParents: number;
      totalClasses: number;
      pendingLeaves: number;
      pendingResets: number;
      pendingAdmissions: number;
      totalBilledFees: number;
      totalCollectedFees: number;
    };
    todayAttendance: { status: string; count: number }[];
    classDistribution: { id: number; className: string; studentCount: number }[];
    recentAuditLogs: { id: number; actor_name: string; action: string; details: string; created_at: string }[];
  } | null>(null);

  const [usersData, setUsersData] = useState<{
    teachers: { userId: number; username: string; fullName: string; employeeCode: string; designation: string; isActive: number }[];
    teacherAssignments: { id: number; teacherUserId: number; className: string; section: string; subjectName: string }[];
    students: { userId: number; username: string; fullName: string; admissionNo: string; rollNo: string; classId: number; className: string; section: string; isActive: number }[];
    parents: { userId: number; username: string; fullName: string; phone: string; relationship: string; isActive: number }[];
    parentLinks: { id: number; parentUserId: number; studentUserId: number; studentName: string; admissionNo: string; className: string; section: string }[];
    resetRequests: { id: number; userId: number | null; usernameAttempted: string; note: string; status: string; createdAt: string }[];
  }>({ teachers: [], teacherAssignments: [], students: [], parents: [], parentLinks: [], resetRequests: [] });

  const [examsData, setExamsData] = useState<{
    exams: { id: number; name: string; start_date: string; end_date: string; results_published: number; academicYear: string }[];
    schedules: { id: number; exam_id: number; className: string; section: string; subjectName: string; exam_date: string; start_time: string; end_time: string; max_marks: number }[];
  }>({ exams: [], schedules: [] });

  const [attendanceClassId, setAttendanceClassId] = useState<number>(0);
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendanceRows, setAttendanceRows] = useState<{ studentUserId: number; fullName: string; admissionNo: string; rollNo: string; status: string | null; markedByName: string | null }[]>([]);

  const [leavesData, setLeavesData] = useState<{
    requests: { id: number; studentName: string; admissionNo: string; className: string; section: string; parentName: string; start_date: string; end_date: string; reason: string; status: string }[];
    staffRequests: { id: number; teacherName: string; employeeCode: string; leave_type: string; start_date: string; end_date: string; reason: string; status: string }[];
  }>({ requests: [], staffRequests: [] });

  const [homeworkList, setHomeworkList] = useState<{ id: number; title: string; className: string; section: string; subjectName: string; teacherName: string; due_date: string; submissionCount: number }[]>([]);
  const [materials, setMaterials] = useState<{ id: number; title: string; subjectName: string; className: string | null; section: string | null; resource_type: string; uploadedByName: string }[]>([]);
  const [ptmSlots, setPtmSlots] = useState<{ id: number; teacherName: string; className: string; section: string; meeting_date: string; start_time: string; end_time: string; location: string }[]>([]);
  const [notices, setNotices] = useState<never[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<never[]>([]);
  const [messages, setMessages] = useState<{ id: number; senderName: string; recipientName: string; subject: string; body: string; created_at: string }[]>([]);
  const [notifData, setNotifData] = useState<{ notifications: never[]; preferences: { inAppEnabled: number; emailEnabled: number; smsEnabled: number; whatsappEnabled: number } }>({
    notifications: [],
    preferences: { inAppEnabled: 1, emailEnabled: 0, smsEnabled: 0, whatsappEnabled: 0 },
  });

  // Seeder & Forms
  const [demoPwd, setDemoPwd] = useState('VikasDemo@2026');
  const [seededCreds, setSeededCreds] = useState<{ role: string; username: string; passwordHint: string; name: string }[]>([]);
  const [seeding, setSeeding] = useState(false);

  const [teacherForm, setTeacherForm] = useState({ fullName: '', username: '', employeeCode: '', designation: 'TGT Educator', qualification: 'M.Sc., B.Ed.', phone: '', email: '', password: '', classId: '', subjectId: '', makeClassTeacher: false });
  const [assignForm, setAssignForm] = useState({ teacherUserId: '', classId: '', subjectId: '', makeClassTeacher: false });
  const [studentForm, setStudentForm] = useState({ fullName: '', admissionNo: '', rollNo: '', classId: '', dob: '', guardianName: '', guardianPhone: '', password: '' });
  const [classForm, setClassForm] = useState({ name: '', section: 'A' });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '' });
  const [parentForm, setParentForm] = useState({ fullName: '', username: '', phone: '', email: '', relationship: 'Parent', password: '', studentUserId: '' });
  const [linkForm, setLinkForm] = useState({ parentUserId: '', studentUserId: '', relationship: 'Parent' });
  const [examForm, setExamForm] = useState({ name: '', startDate: '', endDate: '' });
  const [examSchedForm, setExamSchedForm] = useState({ examId: '', classId: '', subjectId: '', examDate: '', startTime: '09:00', endTime: '12:00', maxMarks: 100, room: 'Main Hall' });
  const [noticeForm, setNoticeForm] = useState({ title: '', category: 'Academic', audience: 'all', targetClassId: '', body: '' });
  const [calForm, setCalForm] = useState({ title: '', eventDate: '', endDate: '', category: 'School Event', description: '' });
  const [ptmForm, setPtmForm] = useState({ teacherUserId: '', classId: '', meetingDate: '', startTime: '09:30', endTime: '12:30', location: 'Room 104' });
  const [msgForm, setMsgForm] = useState({ recipientUserId: '', subject: '', body: '' });

  const classes = catalog?.classes || [];
  const subjects = catalog?.subjects || [];

  useEffect(() => {
    if (!attendanceClassId && classes[0]?.id) setAttendanceClassId(classes[0].id);
  }, [classes, attendanceClassId]);

  const loadCore = useCallback(async () => {
    const [ov, us, ex, lv, hw, mat, ptm, nt, cal, msg, nf] = await Promise.all([
      erpFetch<NonNullable<typeof overview>>('/api/erp/admin/overview'),
      erpFetch<typeof usersData>('/api/erp/admin/users'),
      erpFetch<typeof examsData>('/api/erp/admin/exams'),
      erpFetch<typeof leavesData>('/api/erp/admin/leave-requests'),
      erpFetch<{ homework: typeof homeworkList }>('/api/erp/admin/homework'),
      erpFetch<{ materials: typeof materials }>('/api/erp/admin/materials'),
      erpFetch<{ slots: typeof ptmSlots }>('/api/erp/admin/ptm-slots'),
      erpFetch<{ notices: never[] }>('/api/erp/shared/notices'),
      erpFetch<{ events: never[] }>('/api/erp/shared/calendar'),
      erpFetch<{ messages: typeof messages }>('/api/erp/admin/messages'),
      erpFetch<typeof notifData>('/api/erp/shared/notifications'),
    ]);
    setOverview(ov);
    setUsersData(us);
    setExamsData(ex);
    setLeavesData(lv);
    setHomeworkList(hw.homework || []);
    setMaterials(mat.materials || []);
    setPtmSlots(ptm.slots || []);
    setNotices(nt.notices || []);
    setCalendarEvents(cal.events || []);
    setMessages(msg.messages || []);
    setNotifData(nf);
  }, [erpFetch]);

  useEffect(() => {
    if (user?.role === 'admin') void loadCore();
  }, [user, loadCore]);

  useEffect(() => {
    if (user?.role === 'admin' && attendanceClassId) {
      erpFetch<{ rows: typeof attendanceRows }>(
        `/api/erp/admin/attendance?classId=${attendanceClassId}&date=${encodeURIComponent(attendanceDate)}`
      )
        .then((d) => setAttendanceRows(d.rows || []))
        .catch(() => {});
    }
  }, [user, attendanceClassId, attendanceDate, erpFetch]);

  if (!user) return <Navigate to="/portal/login?role=admin" replace />;
  if (user.role !== 'admin') return <Navigate to={`/portal/${user.role}`} replace />;

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await erpFetch<{
        createdTeachers: number;
        createdStudents: number;
        createdParents: number;
        credentials: typeof seededCreds;
      }>('/api/erp/admin/seed-demo', {
        method: 'POST',
        body: JSON.stringify({ demoPassword: demoPwd }),
      });
      setSeededCreds(res.credentials || []);
      await loadCore();
      showToast(`Demonstration school dataset loaded (${res.createdTeachers} teachers, ${res.createdStudents} students, ${res.createdParents} parents).`);
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setSeeding(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'admissions', label: 'Admissions & Careers', icon: FileText, badge: overview?.stats.pendingAdmissions },
    { id: 'teachers', label: 'Teachers & Assignments', icon: UserCheck },
    { id: 'students', label: 'Students & Classes', icon: GraduationCap },
    { id: 'parents', label: 'Parents & Family Links', icon: Users },
    { id: 'timetable', label: 'Timetable & Generator', icon: Sparkles },
    { id: 'exams', label: 'Exams & Results', icon: BookOpen },
    { id: 'attendance', label: 'Attendance Monitor', icon: ClipboardList },
    { id: 'leaves', label: 'Leaves & Password Resets', icon: KeyRound, badge: (overview?.stats.pendingLeaves || 0) + (overview?.stats.pendingResets || 0) },
    { id: 'homework', label: 'Homework, Materials & PTM', icon: Calendar },
    { id: 'transport_library', label: 'Transport & Library', icon: Bus },
    { id: 'fees', label: 'Fees & Reports', icon: CreditCard },
    { id: 'notices_calendar', label: 'Notices, Calendar & Msgs', icon: Megaphone },
    { id: 'cms_governance', label: 'Website CMS & Governance', icon: Globe },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
  ];

  return (
    <PortalShell
      portalTitle="Administration ERP"
      portalSubtitle={`${schoolProfile.name} · Administration Console`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {toast && (
        <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Active Students', value: overview.stats.totalStudents },
              { label: 'Faculty Members', value: overview.stats.totalTeachers },
              { label: 'Parent Accounts', value: overview.stats.totalParents },
              { label: 'Pending Admissions', value: overview.stats.pendingAdmissions },
              { label: 'Fees Collected', value: `₹${overview.stats.totalCollectedFees.toLocaleString('en-IN')}` },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-[#E4DFD4] rounded-md p-4">
                <div className="text-xs text-[#4A5A54]">{k.label}</div>
                <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{k.value}</div>
              </div>
            ))}
          </div>

          {/* 1-Click Demo Ecosystem Seeder */}
          <div className="bg-[#14332B] text-white rounded-md p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#D8A84E]">Quick Evaluation &amp; Training</div>
              <h2 className="font-serif text-xl font-semibold mt-1">Populate Demonstration School Dataset</h2>
              <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                Creates sample Demo Teachers, Demo Students, a Demo Parent linked to two children, weekly subject quotas, sample attendance, homework, lesson plans, published exam results, transport route, and library books. All entries are clearly marked as demonstration records and can be edited or deactivated anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="text"
                value={demoPwd}
                onChange={(e) => setDemoPwd(e.target.value)}
                aria-label="Password for created demo accounts"
                className="px-3 py-2 text-xs text-[#14221E] bg-white rounded-md font-mono w-40"
              />
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDemo}
                className="px-4 py-2 bg-[#B8862D] hover:bg-[#9E7022] text-white text-xs font-semibold rounded-md whitespace-nowrap"
              >
                {seeding ? 'Populating...' : 'Load Demo School Data'}
              </button>
            </div>
          </div>

          {seededCreds.length > 0 && (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
              <h3 className="font-serif text-base font-semibold text-[#14332B] mb-2">
                Demo Portal Credentials (Also useable right now in Teacher / Student / Parent portals)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {seededCreds.map((c) => (
                  <div key={c.username} className="p-3 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                    <div className="font-semibold text-[#14332B] uppercase">{c.role} · {c.name}</div>
                    <div className="font-mono text-[#1D5C48] mt-1">
                      User: {c.username} · Pass: {c.passwordHint}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
              <h3 className="font-serif text-base font-semibold text-[#14332B] mb-4">Class-Wise Student Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.classDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" />
                    <XAxis dataKey="className" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="studentCount" fill="#14332B" name="Students" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">Today&apos;s Attendance Snapshot &amp; Audit Activity</h3>
              {overview.todayAttendance.length === 0 ? (
                <p className="text-xs text-[#4A5A54]">No attendance marked for today yet.</p>
              ) : (
                <div className="flex flex-wrap gap-3 text-xs">
                  {overview.todayAttendance.map((a) => (
                    <div key={a.status} className="px-3 py-2 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                      <span className="uppercase font-semibold text-[#14332B]">{a.status}:</span>{' '}
                      <span className="font-mono tabular-nums">{a.count}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-3 border-t border-[#E4DFD4] space-y-1.5 text-xs">
                <div className="font-semibold text-[#14332B]">Latest Audit Events</div>
                {overview.recentAuditLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="flex justify-between gap-2 text-[#4A5A54]">
                    <span className="truncate">
                      <strong className="text-[#14332B]">{log.action}</strong> — {log.details || log.actor_name}
                    </span>
                    <span className="font-mono shrink-0">{log.created_at.slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ADMISSIONS & CAREERS */}
      {activeTab === 'admissions' && <AdminAdmissionsCareersPanel onToast={showToast} />}

      {/* 3. TEACHERS */}
      {activeTab === 'teachers' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/teachers', { method: 'POST', body: JSON.stringify(teacherForm) });
                setTeacherForm({ fullName: '', username: '', employeeCode: '', designation: 'TGT Educator', qualification: 'M.Sc., B.Ed.', phone: '', email: '', password: '', classId: '', subjectId: '', makeClassTeacher: false });
                await loadCore();
                showToast('Teacher account created.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Add Faculty Member</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <input required placeholder="Full Name" value={teacherForm.fullName} onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required placeholder="Username (e.g. t.sharma)" value={teacherForm.username} onChange={(e) => setTeacherForm({ ...teacherForm, username: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required placeholder="Employee Code" value={teacherForm.employeeCode} onChange={(e) => setTeacherForm({ ...teacherForm, employeeCode: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required type="password" placeholder="Password (6+ chars)" value={teacherForm.password} onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input placeholder="Designation" value={teacherForm.designation} onChange={(e) => setTeacherForm({ ...teacherForm, designation: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input placeholder="Qualification" value={teacherForm.qualification} onChange={(e) => setTeacherForm({ ...teacherForm, qualification: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Create Teacher Account</button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/teacher-assignments', { method: 'POST', body: JSON.stringify(assignForm) });
                await loadCore();
                showToast('Subject assignment saved.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Assign Class &amp; Subject</h2>
              <select required value={assignForm.teacherUserId} onChange={(e) => setAssignForm({ ...assignForm, teacherUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Select Teacher</option>
                {usersData.teachers.map((t) => <option key={t.userId} value={t.userId}>{t.fullName} ({t.employeeCode})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <select required value={assignForm.classId} onChange={(e) => setAssignForm({ ...assignForm, classId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
                <select required value={assignForm.subjectId} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Subject</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={assignForm.makeClassTeacher} onChange={(e) => setAssignForm({ ...assignForm, makeClassTeacher: e.target.checked })} />
                Designate as Class Teacher
              </label>
              <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Assign Teacher</button>
            </form>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Faculty Directory ({usersData.teachers.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Code / Username</th>
                    <th className="py-2 px-3">Designation</th>
                    <th className="py-2 px-3">Assignments</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {usersData.teachers.map((t) => {
                    const assns = usersData.teacherAssignments.filter((a) => a.teacherUserId === t.userId);
                    return (
                      <tr key={t.userId}>
                        <td className="py-2.5 px-3 font-semibold text-[#14332B]">{t.fullName}</td>
                        <td className="py-2.5 px-3 font-mono">{t.employeeCode} · {t.username}</td>
                        <td className="py-2.5 px-3">{t.designation}</td>
                        <td className="py-2.5 px-3">{assns.map((a) => `${a.className} ${a.section} (${a.subjectName})`).join(', ') || 'None'}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={async () => { await erpFetch(`/api/erp/admin/users/${t.userId}/toggle-active`, { method: 'PATCH' }); await loadCore(); }}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${t.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}
                          >
                            {t.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. STUDENTS & CLASSES/SUBJECTS */}
      {activeTab === 'students' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/students', { method: 'POST', body: JSON.stringify(studentForm) });
                setStudentForm({ fullName: '', admissionNo: '', rollNo: '', classId: '', dob: '', guardianName: '', guardianPhone: '', password: '' });
                await loadCore();
                showToast('Student enrolled.');
              }}
              className="lg:col-span-2 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Enroll Student</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input required placeholder="Student Name" value={studentForm.fullName} onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })} className="col-span-2 px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required placeholder="Admission No." value={studentForm.admissionNo} onChange={(e) => setStudentForm({ ...studentForm, admissionNo: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required placeholder="Roll No." value={studentForm.rollNo} onChange={(e) => setStudentForm({ ...studentForm, rollNo: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <select required value={studentForm.classId} onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
                <input placeholder="Guardian Name" value={studentForm.guardianName} onChange={(e) => setStudentForm({ ...studentForm, guardianName: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input placeholder="Guardian Phone" value={studentForm.guardianPhone} onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required type="password" placeholder="Password (6+)" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Enroll Student</button>
            </form>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4 text-xs">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await erpFetch('/api/erp/admin/classes', { method: 'POST', body: JSON.stringify(classForm) });
                  setClassForm({ name: '', section: 'A' });
                  showToast('Class added (reload portal to refresh catalog).');
                }}
                className="space-y-2 pb-3 border-b border-[#E4DFD4]"
              >
                <div className="font-semibold text-[#14332B]">Add Class &amp; Section</div>
                <div className="flex gap-2">
                  <input required placeholder="Class (e.g. Class IX)" value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} className="flex-1 px-2 py-1.5 border border-[#D7D1C5] rounded" />
                  <input required placeholder="Sec" value={classForm.section} onChange={(e) => setClassForm({ ...classForm, section: e.target.value })} className="w-16 px-2 py-1.5 border border-[#D7D1C5] rounded" />
                </div>
                <button type="submit" className="px-3 py-1.5 bg-[#1D5C48] text-white font-semibold rounded">Add Class</button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await erpFetch('/api/erp/admin/subjects', { method: 'POST', body: JSON.stringify(subjectForm) });
                  setSubjectForm({ name: '', code: '' });
                  showToast('Subject added.');
                }}
                className="space-y-2"
              >
                <div className="font-semibold text-[#14332B]">Add Subject</div>
                <div className="flex gap-2">
                  <input required placeholder="Subject Name" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} className="flex-1 px-2 py-1.5 border border-[#D7D1C5] rounded" />
                  <input required placeholder="CODE" value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} className="w-20 px-2 py-1.5 border border-[#D7D1C5] rounded" />
                </div>
                <button type="submit" className="px-3 py-1.5 bg-[#B8862D] text-white font-semibold rounded">Add Subject</button>
              </form>
            </div>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
            <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Student Directory ({usersData.students.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                    <th className="py-2 px-3">Admission No</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Class</th>
                    <th className="py-2 px-3">Roll No</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {usersData.students.map((s) => (
                    <tr key={s.userId}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#14332B]">{s.admissionNo}</td>
                      <td className="py-2 px-3 font-semibold">{s.fullName}</td>
                      <td className="py-2 px-3">{s.className} {s.section}</td>
                      <td className="py-2 px-3 font-mono">{s.rollNo}</td>
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={async () => { await erpFetch(`/api/erp/admin/users/${s.userId}/toggle-active`, { method: 'PATCH' }); await loadCore(); }}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${s.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}
                        >
                          {s.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. PARENTS & LINKS */}
      {activeTab === 'parents' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/parents', {
                  method: 'POST',
                  body: JSON.stringify({ ...parentForm, studentUserIds: parentForm.studentUserId ? [Number(parentForm.studentUserId)] : [] }),
                });
                setParentForm({ fullName: '', username: '', phone: '', email: '', relationship: 'Parent', password: '', studentUserId: '' });
                await loadCore();
                showToast('Parent account created & linked.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Create Parent Account</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <input required placeholder="Parent Full Name" value={parentForm.fullName} onChange={(e) => setParentForm({ ...parentForm, fullName: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required placeholder="Username" value={parentForm.username} onChange={(e) => setParentForm({ ...parentForm, username: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input placeholder="Phone" value={parentForm.phone} onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required type="password" placeholder="Password (6+)" value={parentForm.password} onChange={(e) => setParentForm({ ...parentForm, password: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <select value={parentForm.studentUserId} onChange={(e) => setParentForm({ ...parentForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Link Child (Optional)</option>
                {usersData.students.map((s) => <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>)}
              </select>
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Create Parent</button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/parent-links', { method: 'POST', body: JSON.stringify(linkForm) });
                await loadCore();
                showToast('Student linked to parent.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Link Sibling / Child to Parent</h2>
              <select required value={linkForm.parentUserId} onChange={(e) => setLinkForm({ ...linkForm, parentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Select Parent</option>
                {usersData.parents.map((p) => <option key={p.userId} value={p.userId}>{p.fullName} ({p.username})</option>)}
              </select>
              <select required value={linkForm.studentUserId} onChange={(e) => setLinkForm({ ...linkForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Select Student</option>
                {usersData.students.map((s) => <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>)}
              </select>
              <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Add Parent-Student Link</button>
            </form>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2 text-xs">
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Active Family Links ({usersData.parentLinks.length})</h3>
            {usersData.parentLinks.map((pl) => {
              const par = usersData.parents.find((p) => p.userId === pl.parentUserId);
              return (
                <div key={pl.id} className="p-2.5 bg-[#F7F5F0] rounded flex items-center justify-between">
                  <span>
                    <strong>{par?.fullName || `Parent #${pl.parentUserId}`}</strong> → {pl.studentName} ({pl.className} {pl.section})
                  </span>
                  <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/parent-links/${pl.id}`, { method: 'DELETE' }); await loadCore(); }} className="text-red-700 hover:underline">
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. TIMETABLE GENERATOR */}
      {activeTab === 'timetable' && <AdminTimetableModule teachers={usersData.teachers} onToast={showToast} />}

      {/* 7. EXAMS & RESULTS */}
      {activeTab === 'exams' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/exams', { method: 'POST', body: JSON.stringify(examForm) });
                setExamForm({ name: '', startDate: '', endDate: '' });
                await loadCore();
                showToast('Examination created.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Create Examination Term</h2>
              <input required placeholder="Examination Name (e.g. Annual Assessment 2027)" value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <div className="grid grid-cols-2 gap-2.5">
                <input required type="date" value={examForm.startDate} onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required type="date" value={examForm.endDate} onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Create Examination</button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch(`/api/erp/admin/exams/${examSchedForm.examId}/schedule`, { method: 'POST', body: JSON.stringify(examSchedForm) });
                await loadCore();
                showToast('Exam paper scheduled.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Add Subject Paper to Date Sheet</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <select required value={examSchedForm.examId} onChange={(e) => setExamSchedForm({ ...examSchedForm, examId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Exam</option>
                  {examsData.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                </select>
                <select required value={examSchedForm.classId} onChange={(e) => setExamSchedForm({ ...examSchedForm, classId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
                <select required value={examSchedForm.subjectId} onChange={(e) => setExamSchedForm({ ...examSchedForm, subjectId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Subject</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <input required type="date" value={examSchedForm.examDate} onChange={(e) => setExamSchedForm({ ...examSchedForm, examDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Add Date Sheet Entry</button>
            </form>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Examinations &amp; Result Publishing</h3>
            {examsData.exams.map((ex) => (
              <div key={ex.id} className="p-3.5 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#14332B] text-sm">{ex.name}</div>
                  <div className="text-[#4A5A54]">{ex.academicYear} · {ex.start_date} to {ex.end_date}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await erpFetch(`/api/erp/admin/exams/${ex.id}/publish`, {
                      method: 'PATCH',
                      body: JSON.stringify({ publish: ex.results_published === 0 }),
                    });
                    await loadCore();
                    showToast(ex.results_published ? 'Results unpublished.' : 'Results published to students & parents!');
                  }}
                  className={`px-3.5 py-1.5 rounded font-semibold ${ex.results_published ? 'bg-emerald-700 text-white' : 'bg-[#B8862D] text-white'}`}
                >
                  {ex.results_published ? 'Published (Click to Unpublish)' : 'Publish Results'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. ATTENDANCE MONITOR */}
      {activeTab === 'attendance' && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Daily Attendance Register Monitor</h2>
            <div className="flex gap-2 text-xs">
              <select value={attendanceClassId} onChange={(e) => setAttendanceClassId(Number(e.target.value))} className="px-3 py-2 border border-[#D7D1C5] rounded-md">
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
              </select>
              <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="px-3 py-2 border border-[#D7D1C5] rounded-md" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                  <th className="py-2 px-3">Roll</th>
                  <th className="py-2 px-3">Student</th>
                  <th className="py-2 px-3">Admission No</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD4]">
                {attendanceRows.map((r) => (
                  <tr key={r.studentUserId}>
                    <td className="py-2 px-3 font-mono">{r.rollNo}</td>
                    <td className="py-2 px-3 font-semibold text-[#14332B]">{r.fullName}</td>
                    <td className="py-2 px-3 font-mono">{r.admissionNo}</td>
                    <td className="py-2 px-3">{r.status ? <StatusBadge status={r.status} /> : <span className="text-[#4A5A54]">Not Marked</span>}</td>
                    <td className="py-2 px-3 text-[#4A5A54]">{r.markedByName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. LEAVES & RESETS */}
      {activeTab === 'leaves' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Staff Leave Applications ({leavesData.staffRequests.length})</h2>
            {leavesData.staffRequests.map((sr) => (
              <div key={sr.id} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#14332B]">{sr.teacherName} ({sr.leave_type})</div>
                  <div className="text-[#4A5A54]">{sr.start_date} → {sr.end_date} · {sr.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={sr.status} />
                  {sr.status === 'pending' && (
                    <>
                      <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/staff-leaves/${sr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }); await loadCore(); }} className="px-2.5 py-1 bg-emerald-700 text-white rounded">Approve</button>
                      <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/staff-leaves/${sr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }); await loadCore(); }} className="px-2.5 py-1 bg-red-700 text-white rounded">Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Student Leave Requests ({leavesData.requests.length})</h2>
            {leavesData.requests.map((lr) => (
              <div key={lr.id} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#14332B]">{lr.studentName} ({lr.className} {lr.section})</div>
                  <div className="text-[#4A5A54]">{lr.start_date} → {lr.end_date} · {lr.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={lr.status} />
                  {lr.status === 'pending' && (
                    <>
                      <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/leave-requests/${lr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }); await loadCore(); }} className="px-2.5 py-1 bg-emerald-700 text-white rounded">Approve</button>
                      <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/leave-requests/${lr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }); await loadCore(); }} className="px-2.5 py-1 bg-red-700 text-white rounded">Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Password Reset Requests ({usersData.resetRequests.length})</h2>
            {usersData.resetRequests.map((rr) => (
              <div key={rr.id} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold">{rr.usernameAttempted}</span> · {rr.note || 'No note'}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={rr.status} />
                  {rr.status === 'pending' && rr.userId && (
                    <button
                      type="button"
                      onClick={async () => {
                        await erpFetch('/api/erp/admin/reset-user-password', {
                          method: 'POST',
                          body: JSON.stringify({ userId: rr.userId, newPassword: demoPwd, requestId: rr.id }),
                        });
                        await loadCore();
                        showToast(`Password reset for ${rr.usernameAttempted} to ${demoPwd}`);
                      }}
                      className="px-2.5 py-1 bg-[#14332B] text-white rounded"
                    >
                      Reset to Temp Password
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10. HOMEWORK, MATERIALS & PTM */}
      {activeTab === 'homework' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">School-Wide Homework Oversight ({homeworkList.length})</h2>
            {homeworkList.map((h) => (
              <div key={h.id} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#14332B]">{h.title} · {h.subjectName}</div>
                  <div className="text-[#4A5A54]">{h.className} {h.section} · By {h.teacherName} · Due {h.due_date}</div>
                </div>
                <span className="font-mono text-[#1D5C48]">{h.submissionCount} submissions</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/ptm-slots', { method: 'POST', body: JSON.stringify(ptmForm) });
                await loadCore();
                showToast('PTM slot created.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h3 className="font-serif text-base font-semibold text-[#14332B]">Schedule PTM Slot</h3>
              <div className="grid grid-cols-2 gap-2">
                <select required value={ptmForm.teacherUserId} onChange={(e) => setPtmForm({ ...ptmForm, teacherUserId: e.target.value })} className="px-2 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Teacher</option>
                  {usersData.teachers.map((t) => <option key={t.userId} value={t.userId}>{t.fullName}</option>)}
                </select>
                <select required value={ptmForm.classId} onChange={(e) => setPtmForm({ ...ptmForm, classId: e.target.value })} className="px-2 py-2 border border-[#D7D1C5] rounded">
                  <option value="">Select Class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
                <input required type="date" value={ptmForm.meetingDate} onChange={(e) => setPtmForm({ ...ptmForm, meetingDate: e.target.value })} className="px-2 py-2 border border-[#D7D1C5] rounded" />
                <input placeholder="Location" value={ptmForm.location} onChange={(e) => setPtmForm({ ...ptmForm, location: e.target.value })} className="px-2 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Create PTM Slot</button>
            </form>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2 text-xs">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">PTM Slots ({ptmSlots.length}) &amp; Study Materials ({materials.length})</h3>
              {ptmSlots.map((ps) => (
                <div key={ps.id} className="p-2 bg-[#F7F5F0] rounded">{ps.meeting_date} · {ps.teacherName} ({ps.className} {ps.section}) · {ps.location}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 11. TRANSPORT & LIBRARY */}
      {activeTab === 'transport_library' && <AdminTransportLibraryPanel students={usersData.students} onToast={showToast} />}

      {/* 12. FEES & REPORTS */}
      {activeTab === 'fees' && <AdminFeesAndReportsPanel students={usersData.students} onToast={showToast} />}

      {/* 13. NOTICES, CALENDAR & MESSAGES */}
      {activeTab === 'notices_calendar' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/notices', { method: 'POST', body: JSON.stringify(noticeForm) });
                setNoticeForm({ title: '', category: 'Academic', audience: 'all', targetClassId: '', body: '' });
                await loadCore();
                showToast('Portal notice broadcasted.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Broadcast Portal Notice</h2>
              <input required placeholder="Notice Title" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <div className="grid grid-cols-2 gap-2">
                <select value={noticeForm.audience} onChange={(e) => setNoticeForm({ ...noticeForm, audience: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="all">All Portals</option>
                  <option value="teachers">Teachers Only</option>
                  <option value="students">Students Only</option>
                  <option value="parents">Parents Only</option>
                  <option value="class">Specific Class</option>
                </select>
                {noticeForm.audience === 'class' && (
                  <select value={noticeForm.targetClassId} onChange={(e) => setNoticeForm({ ...noticeForm, targetClassId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                    <option value="">Select Class</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                  </select>
                )}
              </div>
              <textarea required rows={3} placeholder="Notice content" value={noticeForm.body} onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Broadcast Notice</button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/admin/calendar', { method: 'POST', body: JSON.stringify(calForm) });
                setCalForm({ title: '', eventDate: '', endDate: '', category: 'School Event', description: '' });
                await loadCore();
                showToast('Calendar event added.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Add ERP Calendar Event</h2>
              <input required placeholder="Event Title" value={calForm.title} onChange={(e) => setCalForm({ ...calForm, title: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <div className="grid grid-cols-2 gap-2">
                <input required type="date" value={calForm.eventDate} onChange={(e) => setCalForm({ ...calForm, eventDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <select value={calForm.category} onChange={(e) => setCalForm({ ...calForm, category: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                  <option value="School Event">School Event</option>
                  <option value="Academic">Academic</option>
                  <option value="Examination">Examination</option>
                  <option value="PTM">PTM</option>
                  <option value="Holiday">Holiday</option>
                </select>
              </div>
              <input placeholder="Description" value={calForm.description} onChange={(e) => setCalForm({ ...calForm, description: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Add Calendar Event</button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <NoticesPanel notices={notices} />
            <CalendarPanel events={calendarEvents} />
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await erpFetch('/api/erp/admin/messages', { method: 'POST', body: JSON.stringify(msgForm) });
              setMsgForm({ recipientUserId: '', subject: '', body: '' });
              await loadCore();
              showToast('Direct message sent.');
            }}
            className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
          >
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Direct Message to Parent / Teacher</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select required value={msgForm.recipientUserId} onChange={(e) => setMsgForm({ ...msgForm, recipientUserId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Select Recipient</option>
                {[...usersData.parents, ...usersData.teachers].map((u) => (
                  <option key={u.userId} value={u.userId}>{u.fullName} ({u.username})</option>
                ))}
              </select>
              <input required placeholder="Subject" value={msgForm.subject} onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
            </div>
            <textarea required rows={2} placeholder="Message" value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Send Message</button>
            {messages.length > 0 && (
              <div className="pt-3 border-t border-[#E4DFD4] space-y-1.5">
                {messages.slice(0, 6).map((m) => (
                  <div key={m.id} className="p-2 bg-[#F7F5F0] rounded">
                    <strong>{m.senderName} → {m.recipientName}</strong>: {m.subject} — {m.body}
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      )}

      {/* 14. PUBLIC CMS & GOVERNANCE */}
      {activeTab === 'cms_governance' && <AdminPublicCmsAndGovernancePanel onToast={showToast} />}

      {/* 15. NOTIFICATIONS */}
      {activeTab === 'notifications' && <NotificationsPanel data={notifData} onRefresh={loadCore} />}
    </PortalShell>
  );
}
