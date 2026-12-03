import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  FolderOpen,
  LayoutDashboard,
  MessageSquare,
  NotebookPen,
  Users,
} from 'lucide-react';
import { PortalNavItem, PortalShell } from '../../components/erp/PortalShell';
import {
  CalendarPanel,
  NoticesPanel,
  NotificationsPanel,
  StatusBadge,
  TimetableGrid,
  TimetableSlotEntry,
} from '../../components/erp/SharedWidgets';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { usePageMeta } from '../../hooks/usePageMeta';

export default function TeacherErpPage() {
  const { user, erpFetch, unreadNotifications, uploadErpFile, downloadErpFile } = useErpAuth();
  const { schoolProfile } = useSiteData();
  usePageMeta({
    title: `Teacher Portal | ${schoolProfile.name}`,
    description: `Faculty workspace for ${schoolProfile.name}.`,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 5000);
  };

  const [dashboard, setDashboard] = useState<{
    assignments: { id: number; classId: number; subjectId: number; className: string; section: string; subjectName: string }[];
    classTeacherOf: { classId: number; className: string; section: string }[];
    pendingSubmissionsCount: number;
    pendingLeavesCount: number;
    todaySchedule: { id: number; period_no: number; start_time: string; end_time: string; className: string; section: string; subjectName: string; room: string }[];
  } | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(0);

  const [students, setStudents] = useState<{ userId: number; fullName: string; admissionNo: string; rollNo: string; guardianName: string; guardianPhone: string }[]>([]);
  const [remarkForm, setRemarkForm] = useState({ studentUserId: '', category: 'Academic', remark: '' });

  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attDraft, setAttDraft] = useState<{ studentUserId: number; fullName: string; rollNo: string; status: string; remarks: string }[]>([]);
  const [attHistory, setAttHistory] = useState<{ date: string; present: number; absent: number; late: number }[]>([]);

  const [homeworkList, setHomeworkList] = useState<{ id: number; title: string; className: string; section: string; subjectName: string; due_date: string; submissionCount: number }[]>([]);
  const [hwForm, setHwForm] = useState({ classId: '', subjectId: '', title: '', instructions: '', dueDate: '' });
  const [hwFile, setHwFile] = useState<File | null>(null);
  const [activeHwId, setActiveHwId] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<{ studentUserId: number; studentName: string; rollNo: string; submissionId: number | null; answerText: string | null; status: string | null; teacherFeedback: string | null; attachmentFileId: string | null; attachmentName: string | null }[]>([]);

  const [lessonPlans, setLessonPlans] = useState<{ id: number; className: string; section: string; subjectName: string; unit_title: string; objectives: string; planned_date: string; status: string }[]>([]);
  const [lpForm, setLpForm] = useState({ classId: '', subjectId: '', unitTitle: '', objectives: '', plannedDate: new Date().toISOString().slice(0, 10), notes: '' });

  const [materials, setMaterials] = useState<{ id: number; title: string; chapter: string; resource_type: string; subjectName: string; className: string | null; section: string | null; file_id: string | null; fileName: string | null }[]>([]);
  const [matForm, setMatForm] = useState({ classId: '', subjectId: '', title: '', chapter: '', resourceType: 'Notes', description: '' });
  const [matFile, setMatFile] = useState<File | null>(null);

  const [examsData, setExamsData] = useState<{ exams: { id: number; name: string }[]; schedules: { id: number; exam_id: number; class_id: number; subject_id: number; className: string; section: string; subjectName: string; exam_date: string }[] }>({ exams: [], schedules: [] });
  const [marksExamId, setMarksExamId] = useState<number>(0);
  const [marksRows, setMarksRows] = useState<{ studentUserId: number; fullName: string; rollNo: string; marksObtained: number | string; teacherRemark: string }[]>([]);
  const [maxMarks, setMaxMarks] = useState(100);

  const [studentLeaves, setStudentLeaves] = useState<{ id: number; studentName: string; className: string; section: string; start_date: string; end_date: string; reason: string; status: string }[]>([]);
  const [myLeaves, setMyLeaves] = useState<{ id: number; leave_type: string; start_date: string; end_date: string; reason: string; status: string; review_note: string }[]>([]);
  const [myLeaveForm, setMyLeaveForm] = useState({ leaveType: 'Casual Leave', startDate: '', endDate: '', reason: '' });

  const [ptmData, setPtmData] = useState<{ bookings: { id: number; parentName: string; studentName: string; meetingDate: string; startTime: string; status: string; parent_note: string }[] }>({ bookings: [] });
  const [msgData, setMsgData] = useState<{ messages: { id: number; senderName: string; recipientName: string; subject: string; body: string; created_at: string }[]; parentRecipients: { userId: number; fullName: string; studentUserId: number; studentName: string }[] }>({ messages: [], parentRecipients: [] });
  const [msgForm, setMsgForm] = useState({ recipientUserId: '', studentUserId: '', subject: '', body: '' });

  const [timetableEntries, setTimetableEntries] = useState<TimetableSlotEntry[]>([]);
  const [notices, setNotices] = useState<never[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<never[]>([]);
  const [notifData, setNotifData] = useState<{ notifications: never[]; preferences: { inAppEnabled: number; emailEnabled: number; smsEnabled: number; whatsappEnabled: number } }>({
    notifications: [],
    preferences: { inAppEnabled: 1, emailEnabled: 0, smsEnabled: 0, whatsappEnabled: 0 },
  });

  const loadAll = useCallback(async () => {
    const [d, hw, lp, mat, ex, sl, ml, ptm, msg, tt, nt, cal, nf] = await Promise.all([
      erpFetch<NonNullable<typeof dashboard>>('/api/erp/teacher/dashboard'),
      erpFetch<{ homework: typeof homeworkList }>('/api/erp/teacher/homework'),
      erpFetch<{ plans: typeof lessonPlans }>('/api/erp/teacher/lesson-plans'),
      erpFetch<{ materials: typeof materials }>('/api/erp/teacher/materials'),
      erpFetch<typeof examsData>('/api/erp/teacher/exams'),
      erpFetch<{ requests: typeof studentLeaves }>('/api/erp/teacher/leave-requests'),
      erpFetch<{ requests: typeof myLeaves }>('/api/erp/teacher/my-leaves'),
      erpFetch<typeof ptmData>('/api/erp/teacher/ptm'),
      erpFetch<typeof msgData>('/api/erp/teacher/messages'),
      erpFetch<{ entries: TimetableSlotEntry[] }>('/api/erp/teacher/timetable'),
      erpFetch<{ notices: never[] }>('/api/erp/shared/notices'),
      erpFetch<{ events: never[] }>('/api/erp/shared/calendar'),
      erpFetch<typeof notifData>('/api/erp/shared/notifications'),
    ]);
    setDashboard(d);
    setHomeworkList(hw.homework || []);
    setLessonPlans(lp.plans || []);
    setMaterials(mat.materials || []);
    setExamsData(ex);
    setStudentLeaves(sl.requests || []);
    setMyLeaves(ml.requests || []);
    setPtmData(ptm);
    setMsgData(msg);
    setTimetableEntries(tt.entries || []);
    setNotices(nt.notices || []);
    setCalendarEvents(cal.events || []);
    setNotifData(nf);

    if (!selectedClassId && d.assignments[0]) {
      setSelectedClassId(d.assignments[0].classId);
      setSelectedSubjectId(d.assignments[0].subjectId);
      setHwForm((p) => ({ ...p, classId: String(d.assignments[0].classId), subjectId: String(d.assignments[0].subjectId) }));
      setLpForm((p) => ({ ...p, classId: String(d.assignments[0].classId), subjectId: String(d.assignments[0].subjectId) }));
      setMatForm((p) => ({ ...p, classId: String(d.assignments[0].classId), subjectId: String(d.assignments[0].subjectId) }));
    }
    if (!marksExamId && ex.exams[0]) {
      setMarksExamId(ex.exams[0].id);
    }
  }, [erpFetch, selectedClassId, marksExamId]);

  useEffect(() => {
    if (user?.role === 'teacher') void loadAll();
  }, [user, loadAll]);

  useEffect(() => {
    if (user?.role === 'teacher' && selectedClassId) {
      erpFetch<{ students: typeof students }>(`/api/erp/teacher/students?classId=${selectedClassId}`)
        .then((d) => setStudents(d.students || []))
        .catch(() => {});
      erpFetch<{ rows: { studentUserId: number; fullName: string; rollNo: string; status: string | null; remarks: string | null }[]; history: typeof attHistory }>(
        `/api/erp/teacher/attendance?classId=${selectedClassId}&date=${encodeURIComponent(attDate)}`
      )
        .then((d) => {
          setAttDraft(
            (d.rows || []).map((r) => ({
              studentUserId: r.studentUserId,
              fullName: r.fullName,
              rollNo: r.rollNo,
              status: r.status || 'present',
              remarks: r.remarks || '',
            }))
          );
          setAttHistory(d.history || []);
        })
        .catch(() => {});
    }
  }, [user, selectedClassId, attDate, erpFetch]);

  useEffect(() => {
    if (user?.role === 'teacher' && marksExamId && selectedClassId && selectedSubjectId) {
      erpFetch<{ rows: { studentUserId: number; fullName: string; rollNo: string; marksObtained: number | null; teacherRemark: string | null }[] }>(
        `/api/erp/teacher/marks?examId=${marksExamId}&classId=${selectedClassId}&subjectId=${selectedSubjectId}`
      )
        .then((d) =>
          setMarksRows(
            (d.rows || []).map((r) => ({
              studentUserId: r.studentUserId,
              fullName: r.fullName,
              rollNo: r.rollNo,
              marksObtained: r.marksObtained ?? '',
              teacherRemark: r.teacherRemark || '',
            }))
          )
        )
        .catch(() => {});
    }
  }, [user, marksExamId, selectedClassId, selectedSubjectId, erpFetch]);

  if (!user) return <Navigate to="/portal/login?role=teacher" replace />;
  if (user.role !== 'teacher') return <Navigate to={`/portal/${user.role}`} replace />;

  const uniqueClasses = Array.from(
    new Map(
      [...(dashboard?.assignments || []), ...(dashboard?.classTeacherOf || [])].map((c) => [
        c.classId,
        { classId: c.classId, label: `${c.className} ${c.section}` },
      ])
    ).values()
  );

  const navItems: PortalNavItem[] = [
    { id: 'dashboard', label: 'Faculty Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Class Roster & Remarks', icon: Users },
    { id: 'attendance', label: 'Mark Attendance', icon: ClipboardCheck },
    { id: 'homework', label: 'Homework & Submissions', icon: BookOpen, badge: dashboard?.pendingSubmissionsCount },
    { id: 'lessons', label: 'Lesson Plans', icon: NotebookPen },
    { id: 'materials', label: 'Study Materials', icon: FolderOpen },
    { id: 'marks', label: 'Exam Marks Entry', icon: Award },
    { id: 'leaves', label: 'Student & My Leaves', icon: FileText, badge: dashboard?.pendingLeavesCount },
    { id: 'ptm_messages', label: 'PTM & Parent Messages', icon: MessageSquare },
    { id: 'timetable', label: 'My Teaching Timetable', icon: Clock },
    { id: 'notices_calendar', label: 'Notices & Calendar', icon: Calendar },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
  ];

  const classSelectorHeader = uniqueClasses.length > 0 && (
    <select
      value={selectedClassId}
      onChange={(e) => setSelectedClassId(Number(e.target.value))}
      aria-label="Active assigned class"
      className="px-2.5 py-1.5 text-xs border border-[#D7D1C5] rounded-md bg-white"
    >
      {uniqueClasses.map((c) => (
        <option key={c.classId} value={c.classId}>
          {c.label}
        </option>
      ))}
    </select>
  );

  return (
    <PortalShell
      portalTitle="Teacher Portal"
      portalSubtitle={`${schoolProfile.name} · Faculty Workspace`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerExtra={classSelectorHeader}
    >
      {toast && (
        <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* DASHBOARD */}
      {activeTab === 'dashboard' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-4">
              <div className="text-xs text-[#4A5A54]">Assigned Subjects</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{dashboard.assignments.length}</div>
            </div>
            <div className="bg-white border border-[#E4DFD4] rounded-md p-4">
              <div className="text-xs text-[#4A5A54]">Pending HW Reviews</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{dashboard.pendingSubmissionsCount}</div>
            </div>
            <div className="bg-white border border-[#E4DFD4] rounded-md p-4">
              <div className="text-xs text-[#4A5A54]">Student Leave Requests</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{dashboard.pendingLeavesCount}</div>
            </div>
            <div className="bg-white border border-[#E4DFD4] rounded-md p-4">
              <div className="text-xs text-[#4A5A54]">Today&apos;s Periods</div>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{dashboard.todaySchedule.length}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Assigned Classes &amp; Subjects</h2>
              {dashboard.assignments.map((a) => (
                <div key={a.id} className="p-3 bg-[#F7F5F0] rounded flex justify-between text-xs">
                  <span className="font-semibold text-[#14332B]">{a.className} {a.section}</span>
                  <span className="text-[#1D5C48] font-medium">{a.subjectName}</span>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Today&apos;s Teaching Schedule</h2>
              {dashboard.todaySchedule.length === 0 ? (
                <p className="text-xs text-[#4A5A54]">No scheduled classes for today in published timetable.</p>
              ) : (
                dashboard.todaySchedule.map((p) => (
                  <div key={p.id} className="p-3 bg-[#F7F5F0] rounded flex justify-between text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#14332B]">P{p.period_no} ({p.start_time}–{p.end_time})</span>
                      <span className="ml-2 text-[#14221E]">{p.subjectName}</span>
                    </div>
                    <span className="text-[#4A5A54]">{p.className} {p.section}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* STUDENTS & REMARKS */}
      {activeTab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-md p-5">
            <h2 className="font-serif text-lg font-semibold text-[#14332B] mb-3">Students in Selected Class ({students.length})</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                  <th className="py-2 px-2">Roll</th>
                  <th className="py-2 px-2">Name</th>
                  <th className="py-2 px-2">Admission No</th>
                  <th className="py-2 px-2">Guardian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD4]">
                {students.map((s) => (
                  <tr key={s.userId}>
                    <td className="py-2 px-2 font-mono">{s.rollNo}</td>
                    <td className="py-2 px-2 font-semibold text-[#14332B]">{s.fullName}</td>
                    <td className="py-2 px-2 font-mono">{s.admissionNo}</td>
                    <td className="py-2 px-2 text-[#4A5A54]">{s.guardianName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await erpFetch('/api/erp/teacher/remarks', { method: 'POST', body: JSON.stringify(remarkForm) });
              setRemarkForm({ studentUserId: '', category: 'Academic', remark: '' });
              showToast('Student remark recorded & parent notified.');
            }}
            className="lg:col-span-5 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs h-fit"
          >
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Post Faculty Remark</h3>
            <select required value={remarkForm.studentUserId} onChange={(e) => setRemarkForm({ ...remarkForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
              <option value="">Select Student</option>
              {students.map((s) => <option key={s.userId} value={s.userId}>{s.fullName} (Roll {s.rollNo})</option>)}
            </select>
            <select value={remarkForm.category} onChange={(e) => setRemarkForm({ ...remarkForm, category: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
              <option value="Academic">Academic</option>
              <option value="Co-Curricular">Co-Curricular</option>
              <option value="Conduct & Effort">Conduct &amp; Effort</option>
            </select>
            <textarea required rows={3} placeholder="Observation / appreciation / guidance note" value={remarkForm.remark} onChange={(e) => setRemarkForm({ ...remarkForm, remark: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <button type="submit" className="w-full py-2 bg-[#14332B] text-white font-semibold rounded">Post Remark</button>
          </form>
        </div>
      )}

      {/* ATTENDANCE MARKING */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Mark Daily Attendance</h2>
              <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="px-3 py-1.5 text-xs border border-[#D7D1C5] rounded-md" />
            </div>

            <div className="space-y-2 text-xs">
              {attDraft.map((row, idx) => (
                <div key={row.studentUserId} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[#4A5A54] mr-2">#{row.rollNo}</span>
                    <span className="font-semibold text-[#14332B]">{row.fullName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['present', 'absent', 'late', 'half_day', 'approved_leave'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          const next = [...attDraft];
                          next[idx] = { ...next[idx], status: st };
                          setAttDraft(next);
                        }}
                        className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                          row.status === st ? 'bg-[#14332B] text-white border-[#14332B]' : 'bg-white border-[#D7D1C5]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                    <input
                      placeholder="Remark"
                      value={row.remarks}
                      onChange={(e) => {
                        const next = [...attDraft];
                        next[idx] = { ...next[idx], remarks: e.target.value };
                        setAttDraft(next);
                      }}
                      className="px-2 py-1 border border-[#D7D1C5] rounded bg-white w-28"
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={async () => {
                await erpFetch('/api/erp/teacher/attendance', {
                  method: 'POST',
                  body: JSON.stringify({ classId: selectedClassId, date: attDate, entries: attDraft }),
                });
                showToast(`Attendance saved for ${attDate}.`);
              }}
              className="px-5 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md"
            >
              Submit Class Attendance
            </button>
          </div>

          {attHistory.length > 0 && (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 text-xs">
              <h3 className="font-serif text-base font-semibold text-[#14332B] mb-2">Recent 14-Day History</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {attHistory.map((h) => (
                  <div key={h.date} className="p-2.5 bg-[#F7F5F0] rounded">
                    <div className="font-mono font-semibold text-[#14332B]">{h.date}</div>
                    <div className="text-[#4A5A54]">P: {h.present} · A: {h.absent} · L: {h.late}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* HOMEWORK & SUBMISSIONS */}
      {activeTab === 'homework' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              let attachmentFileId: string | undefined;
              if (hwFile) {
                const up = await uploadErpFile(hwFile, { visibility: 'class', targetClassId: Number(hwForm.classId) });
                attachmentFileId = up.fileId;
              }
              await erpFetch('/api/erp/teacher/homework', {
                method: 'POST',
                body: JSON.stringify({ ...hwForm, attachmentFileId }),
              });
              setHwForm({ ...hwForm, title: '', instructions: '', dueDate: '' });
              setHwFile(null);
              await loadAll();
              showToast('Homework assigned to class.');
            }}
            className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
          >
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Assign New Homework</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select required value={hwForm.classId} onChange={(e) => setHwForm({ ...hwForm, classId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Class</option>
                {uniqueClasses.map((c) => <option key={c.classId} value={c.classId}>{c.label}</option>)}
              </select>
              <select required value={hwForm.subjectId} onChange={(e) => setHwForm({ ...hwForm, subjectId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Subject</option>
                {dashboard?.assignments.map((a) => <option key={a.id} value={a.subjectId}>{a.subjectName}</option>)}
              </select>
              <input required type="date" value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
            </div>
            <input required placeholder="Homework Title" value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <textarea required rows={3} placeholder="Detailed instructions" value={hwForm.instructions} onChange={(e) => setHwForm({ ...hwForm, instructions: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input type="file" onChange={(e) => setHwFile(e.target.files?.[0] || null)} className="text-xs" />
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Assign Homework</button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2.5 text-xs">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">Assigned Homework ({homeworkList.length})</h3>
              {homeworkList.map((h) => (
                <div key={h.id} className="p-3 bg-[#F7F5F0] rounded flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#14332B]">{h.title}</div>
                    <div className="text-[#4A5A54]">{h.className} {h.section} · {h.subjectName} · Due {h.due_date}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setActiveHwId(h.id);
                      const d = await erpFetch<{ submissions: typeof submissions }>(`/api/erp/teacher/homework/${h.id}/submissions`);
                      setSubmissions(d.submissions || []);
                    }}
                    className="px-3 py-1 bg-[#1D5C48] text-white rounded font-semibold"
                  >
                    Submissions ({h.submissionCount})
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2.5 text-xs">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">
                {activeHwId ? 'Student Submissions Review' : 'Select homework to review submissions'}
              </h3>
              {submissions.map((s) => (
                <div key={s.studentUserId} className="p-3 bg-[#F7F5F0] rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#14332B]">#{s.rollNo} {s.studentName}</span>
                    <StatusBadge status={s.status || 'pending'} />
                  </div>
                  {s.answerText && <p className="text-[#14221E] bg-white p-2 rounded border border-[#E4DFD4]">{s.answerText}</p>}
                  {s.attachmentFileId && (
                    <button type="button" onClick={() => downloadErpFile(s.attachmentFileId!, s.attachmentName || 'submission')} className="text-[#1D5C48] underline">
                      Download {s.attachmentName || 'Attachment'}
                    </button>
                  )}
                  {s.submissionId && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await erpFetch(`/api/erp/teacher/submissions/${s.submissionId}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'reviewed', teacherFeedback: 'Well done.' }),
                          });
                          const d = await erpFetch<{ submissions: typeof submissions }>(`/api/erp/teacher/homework/${activeHwId}/submissions`);
                          setSubmissions(d.submissions || []);
                          showToast('Submission marked reviewed.');
                        }}
                        className="px-2.5 py-1 bg-emerald-700 text-white rounded"
                      >
                        Approve / Review
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await erpFetch(`/api/erp/teacher/submissions/${s.submissionId}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'resubmission_required', teacherFeedback: 'Please revise and resubmit.' }),
                          });
                          const d = await erpFetch<{ submissions: typeof submissions }>(`/api/erp/teacher/homework/${activeHwId}/submissions`);
                          setSubmissions(d.submissions || []);
                        }}
                        className="px-2.5 py-1 bg-amber-700 text-white rounded"
                      >
                        Request Revision
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LESSON PLANS */}
      {activeTab === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await erpFetch('/api/erp/teacher/lesson-plans', { method: 'POST', body: JSON.stringify(lpForm) });
              setLpForm({ ...lpForm, unitTitle: '', objectives: '', notes: '' });
              await loadAll();
              showToast('Lesson plan saved.');
            }}
            className="lg:col-span-5 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Create Lesson Plan</h2>
            <div className="grid grid-cols-2 gap-2">
              <select required value={lpForm.classId} onChange={(e) => setLpForm({ ...lpForm, classId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Class</option>
                {uniqueClasses.map((c) => <option key={c.classId} value={c.classId}>{c.label}</option>)}
              </select>
              <select required value={lpForm.subjectId} onChange={(e) => setLpForm({ ...lpForm, subjectId: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="">Subject</option>
                {dashboard?.assignments.map((a) => <option key={a.id} value={a.subjectId}>{a.subjectName}</option>)}
              </select>
            </div>
            <input required placeholder="Unit / Chapter Title" value={lpForm.unitTitle} onChange={(e) => setLpForm({ ...lpForm, unitTitle: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <input required type="date" value={lpForm.plannedDate} onChange={(e) => setLpForm({ ...lpForm, plannedDate: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <textarea required rows={3} placeholder="Learning Objectives" value={lpForm.objectives} onChange={(e) => setLpForm({ ...lpForm, objectives: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <button type="submit" className="w-full py-2 bg-[#14332B] text-white font-semibold rounded">Save Lesson Plan</button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">My Lesson Plans ({lessonPlans.length})</h2>
            {lessonPlans.map((lp) => (
              <div key={lp.id} className="p-3.5 bg-[#F7F5F0] rounded space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#14332B] text-sm">{lp.unit_title}</div>
                    <div className="text-[#4A5A54]">{lp.className} {lp.section} · {lp.subjectName} · {lp.planned_date}</div>
                  </div>
                  <select
                    value={lp.status}
                    onChange={async (e) => {
                      await erpFetch(`/api/erp/teacher/lesson-plans/${lp.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      await loadAll();
                    }}
                    className="px-2 py-1 border border-[#D7D1C5] rounded bg-white"
                  >
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <p className="text-[#14221E]">{lp.objectives}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STUDY MATERIALS */}
      {activeTab === 'materials' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              let fileId: string | undefined;
              if (matFile) {
                const up = await uploadErpFile(matFile, { visibility: 'class', targetClassId: Number(matForm.classId) });
                fileId = up.fileId;
              }
              await erpFetch('/api/erp/teacher/materials', { method: 'POST', body: JSON.stringify({ ...matForm, fileId }) });
              setMatForm({ ...matForm, title: '', chapter: '', description: '' });
              setMatFile(null);
              await loadAll();
              showToast('Study material published.');
            }}
            className="lg:col-span-5 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Upload Study Material</h2>
            <select required value={matForm.classId} onChange={(e) => setMatForm({ ...matForm, classId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
              <option value="">Class</option>
              {uniqueClasses.map((c) => <option key={c.classId} value={c.classId}>{c.label}</option>)}
            </select>
            <select required value={matForm.subjectId} onChange={(e) => setMatForm({ ...matForm, subjectId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
              <option value="">Subject</option>
              {dashboard?.assignments.map((a) => <option key={a.id} value={a.subjectId}>{a.subjectName}</option>)}
            </select>
            <input required placeholder="Resource Title" value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <input placeholder="Chapter / Topic" value={matForm.chapter} onChange={(e) => setMatForm({ ...matForm, chapter: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <textarea rows={2} placeholder="Description" value={matForm.description} onChange={(e) => setMatForm({ ...matForm, description: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
            <input type="file" onChange={(e) => setMatFile(e.target.files?.[0] || null)} />
            <button type="submit" className="w-full py-2 bg-[#14332B] text-white font-semibold rounded">Publish Material</button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2.5 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Published Resources ({materials.length})</h2>
            {materials.map((m) => (
              <div key={m.id} className="p-3 bg-[#F7F5F0] rounded flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#14332B]">{m.title} ({m.resource_type})</div>
                  <div className="text-[#4A5A54]">{m.className} {m.section} · {m.subjectName} {m.chapter ? `· ${m.chapter}` : ''}</div>
                </div>
                <div className="flex gap-2">
                  {m.file_id && (
                    <button type="button" onClick={() => downloadErpFile(m.file_id!, m.fileName || 'material')} className="text-[#1D5C48] underline">Download</button>
                  )}
                  <button type="button" onClick={async () => { await erpFetch(`/api/erp/teacher/materials/${m.id}`, { method: 'DELETE' }); await loadAll(); }} className="text-red-700">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXAM MARKS ENTRY */}
      {activeTab === 'marks' && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Enter Examination Marks</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <select value={marksExamId} onChange={(e) => setMarksExamId(Number(e.target.value))} className="px-2.5 py-1.5 border border-[#D7D1C5] rounded">
                {examsData.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
              <select value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(Number(e.target.value))} className="px-2.5 py-1.5 border border-[#D7D1C5] rounded">
                {dashboard?.assignments.map((a) => <option key={a.id} value={a.subjectId}>{a.subjectName}</option>)}
              </select>
              <input type="number" min={10} max={200} value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} className="w-20 px-2 py-1.5 border border-[#D7D1C5] rounded" title="Maximum Marks" />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {marksRows.map((r, idx) => (
              <div key={r.studentUserId} className="p-2.5 bg-[#F7F5F0] rounded grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-4 font-semibold text-[#14332B]">#{r.rollNo} {r.fullName}</div>
                <input
                  type="number"
                  min={0}
                  max={maxMarks}
                  placeholder={`0-${maxMarks}`}
                  value={r.marksObtained}
                  onChange={(e) => {
                    const next = [...marksRows];
                    next[idx] = { ...next[idx], marksObtained: e.target.value };
                    setMarksRows(next);
                  }}
                  className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-[#D7D1C5] rounded tabular-nums"
                />
                <input
                  placeholder="Subject teacher remark"
                  value={r.teacherRemark}
                  onChange={(e) => {
                    const next = [...marksRows];
                    next[idx] = { ...next[idx], teacherRemark: e.target.value };
                    setMarksRows(next);
                  }}
                  className="sm:col-span-5 px-2.5 py-1.5 bg-white border border-[#D7D1C5] rounded"
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={async () => {
              await erpFetch('/api/erp/teacher/marks', {
                method: 'POST',
                body: JSON.stringify({ examId: marksExamId, classId: selectedClassId, subjectId: selectedSubjectId, maxMarks, entries: marksRows }),
              });
              showToast('Marks saved cleanly.');
            }}
            className="px-5 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded"
          >
            Save Subject Marks
          </button>
        </div>
      )}

      {/* LEAVES (STUDENT REVIEWS + OWN STAFF LEAVES) */}
      {activeTab === 'leaves' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Student Leave Requests ({studentLeaves.length})</h2>
            {studentLeaves.map((lr) => (
              <div key={lr.id} className="p-3 bg-[#F7F5F0] rounded space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#14332B]">{lr.studentName} ({lr.className} {lr.section})</span>
                  <StatusBadge status={lr.status} />
                </div>
                <div className="text-[#4A5A54]">{lr.start_date} → {lr.end_date} · {lr.reason}</div>
                {lr.status === 'pending' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={async () => { await erpFetch(`/api/erp/teacher/leave-requests/${lr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }); await loadAll(); }} className="px-2.5 py-1 bg-emerald-700 text-white rounded">Approve</button>
                    <button type="button" onClick={async () => { await erpFetch(`/api/erp/teacher/leave-requests/${lr.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }); await loadAll(); }} className="px-2.5 py-1 bg-red-700 text-white rounded">Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/teacher/my-leaves', { method: 'POST', body: JSON.stringify(myLeaveForm) });
                setMyLeaveForm({ leaveType: 'Casual Leave', startDate: '', endDate: '', reason: '' });
                await loadAll();
                showToast('Staff leave application submitted to Admin.');
              }}
              className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Apply for Faculty Leave</h2>
              <select value={myLeaveForm.leaveType} onChange={(e) => setMyLeaveForm({ ...myLeaveForm, leaveType: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                <option value="Casual Leave">Casual Leave</option>
                <option value="Medical Leave">Medical Leave</option>
                <option value="Earned Leave">Earned Leave</option>
                <option value="Academic Duty">Academic Duty</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required type="date" value={myLeaveForm.startDate} onChange={(e) => setMyLeaveForm({ ...myLeaveForm, startDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <input required type="date" value={myLeaveForm.endDate} onChange={(e) => setMyLeaveForm({ ...myLeaveForm, endDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
              </div>
              <textarea required rows={2} placeholder="Reason" value={myLeaveForm.reason} onChange={(e) => setMyLeaveForm({ ...myLeaveForm, reason: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Submit Staff Leave</button>
            </form>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2 text-xs">
              <h3 className="font-semibold text-[#14332B]">My Staff Leave History ({myLeaves.length})</h3>
              {myLeaves.map((m) => (
                <div key={m.id} className="p-2.5 bg-[#F7F5F0] rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{m.leave_type} · {m.start_date} → {m.end_date}</div>
                    <div className="text-[#4A5A54]">{m.reason}</div>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PTM & MESSAGES */}
      {activeTab === 'ptm_messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">PTM Bookings ({ptmData.bookings.length})</h2>
            {ptmData.bookings.map((b) => (
              <div key={b.id} className="p-3 bg-[#F7F5F0] rounded space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#14332B]">{b.parentName} (for {b.studentName})</span>
                  <StatusBadge status={b.status} />
                </div>
                <div className="text-[#4A5A54]">{b.meetingDate} · {b.startTime} · {b.parent_note}</div>
                {b.status === 'requested' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={async () => { await erpFetch(`/api/erp/teacher/ptm/${b.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'confirmed' }) }); await loadAll(); }} className="px-2.5 py-1 bg-emerald-700 text-white rounded">Confirm</button>
                    <button type="button" onClick={async () => { await erpFetch(`/api/erp/teacher/ptm/${b.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) }); await loadAll(); }} className="px-2.5 py-1 bg-red-700 text-white rounded">Cancel</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Message Linked Parents</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/api/erp/teacher/messages', { method: 'POST', body: JSON.stringify(msgForm) });
                setMsgForm({ recipientUserId: '', studentUserId: '', subject: '', body: '' });
                await loadAll();
                showToast('Message sent to parent.');
              }}
              className="space-y-2.5 pb-3 border-b border-[#E4DFD4]"
            >
              <select
                required
                value={msgForm.recipientUserId}
                onChange={(e) => {
                  const rec = msgData.parentRecipients.find((p) => String(p.userId) === e.target.value);
                  setMsgForm({ ...msgForm, recipientUserId: e.target.value, studentUserId: rec ? String(rec.studentUserId) : '' });
                }}
                className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded"
              >
                <option value="">Select Parent Recipient</option>
                {msgData.parentRecipients.map((p) => (
                  <option key={`${p.userId}-${p.studentUserId}`} value={p.userId}>
                    {p.fullName} (Parent of {p.studentName})
                  </option>
                ))}
              </select>
              <input required placeholder="Subject" value={msgForm.subject} onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <textarea required rows={2} placeholder="Message" value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
              <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Send Message</button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {msgData.messages.map((m) => (
                <div key={m.id} className="p-2.5 bg-[#F7F5F0] rounded">
                  <div className="font-semibold text-[#14332B]">{m.senderName} → {m.recipientName}: {m.subject}</div>
                  <div className="text-[#4A5A54]">{m.body}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TIMETABLE */}
      {activeTab === 'timetable' && <TimetableGrid entries={timetableEntries} mode="teacher" />}

      {/* NOTICES & CALENDAR */}
      {activeTab === 'notices_calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <NoticesPanel notices={notices} />
          <CalendarPanel events={calendarEvents} />
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && <NotificationsPanel data={notifData} onRefresh={loadAll} />}
    </PortalShell>
  );
}
