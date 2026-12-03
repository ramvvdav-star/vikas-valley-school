import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Bus,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FolderOpen,
  LayoutDashboard,
  Megaphone,
  User,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PortalNavItem, PortalShell } from '../../components/erp/PortalShell';
import {
  AttendancePanel,
  AttendanceSummary,
  CalendarPanel,
  ExamResultBundle,
  NoticesPanel,
  NotificationsPanel,
  ResultsAndProgressPanel,
  StatusBadge,
  TimetableGrid,
  TimetableSlotEntry,
} from '../../components/erp/SharedWidgets';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { usePageMeta } from '../../hooks/usePageMeta';

export default function StudentErpPage() {
  const { user, erpFetch, unreadNotifications, uploadErpFile, downloadErpFile } = useErpAuth();
  const { schoolProfile } = useSiteData();
  usePageMeta({
    title: `Student Portal | ${schoolProfile.name}`,
    description: `Student academic portal for ${schoolProfile.name}.`,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 5000);
  };

  const [dashboard, setDashboard] = useState<{
    student: { fullName: string; admissionNo: string; rollNo: string; className: string; section: string; classTeacherName: string | null };
    todayTimetable: { id: number; period_no: number; start_time: string; end_time: string; subjectName: string; teacherName: string | null }[];
    attendance: AttendanceSummary;
    pendingHomework: { id: number; title: string; dueDate: string; subjectName: string; status: string }[];
    upcomingExams: { id: number; name: string; startDate: string; endDate: string }[];
  } | null>(null);

  const [profileData, setProfileData] = useState<{
    profile: { fullName: string; admissionNo: string; rollNo: string; className: string; section: string; academicYear: string; dob: string; guardianName: string; guardianPhone: string; classTeacherName: string | null } | null;
    transport: { pickupStop: string; routeCode: string; routeName: string; departureTime: string; vehicleNo: string } | null;
  }>({ profile: null, transport: null });

  const [selectedMonth, setSelectedMonth] = useState('');
  const [attData, setAttData] = useState<{ overall: AttendanceSummary; records: { id: number; date: string; status: string; remarks: string }[]; monthlyTrend: ({ month: string } & AttendanceSummary)[] }>({
    overall: { total: 0, present: 0, absent: 0, late: 0, halfDay: 0, approvedLeave: 0, percentage: 0 },
    records: [],
    monthlyTrend: [],
  });

  const [timetableEntries, setTimetableEntries] = useState<TimetableSlotEntry[]>([]);
  const [homework, setHomework] = useState<{ id: number; title: string; instructions: string; dueDate: string; allowSubmission: number; subjectName: string; teacherName: string; status: string; answerText: string | null; teacherFeedback: string | null; attachmentFileId: string | null; attachmentName: string | null }[]>([]);
  const [hwDrafts, setHwDrafts] = useState<Record<number, { text: string; file: File | null }>>({});

  const [materials, setMaterials] = useState<{ id: number; title: string; chapter: string; resourceType: string; description: string; subjectName: string; uploadedByName: string; fileId: string | null; fileName: string | null }[]>([]);
  const [examSchedules, setExamSchedules] = useState<{ id: number; examName: string; subjectName: string; exam_date: string; start_time: string; end_time: string; max_marks: number; room: string }[]>([]);
  const [progress, setProgress] = useState<{
    examResults: ExamResultBundle[];
    latest: ExamResultBundle | null;
    remarks: { category: string; remark: string; createdAt: string; teacherName: string }[];
  }>({ examResults: [], latest: null, remarks: [] });

  const [feesData, setFeesData] = useState<{
    configured: boolean;
    academicYear?: string;
    annualFeeAmount?: number;
    paidAmount?: number;
    outstandingAmount?: number;
    dueDate?: string;
    notes?: string;
    payments?: { id: number; amountPaid: number; paymentMode: string; receiptNo: string; paidOn: string }[];
  }>({ configured: false });

  const [notices, setNotices] = useState<never[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<never[]>([]);
  const [notifData, setNotifData] = useState<{ notifications: never[]; preferences: { inAppEnabled: number; emailEnabled: number; smsEnabled: number; whatsappEnabled: number } }>({
    notifications: [],
    preferences: { inAppEnabled: 1, emailEnabled: 0, smsEnabled: 0, whatsappEnabled: 0 },
  });

  const loadAll = useCallback(async () => {
    const [d, pr, tt, hw, mat, ex, prog, fe, nt, cal, nf] = await Promise.all([
      erpFetch<NonNullable<typeof dashboard>>('/api/erp/student/dashboard'),
      erpFetch<typeof profileData>('/api/erp/student/profile'),
      erpFetch<{ entries: TimetableSlotEntry[] }>('/api/erp/student/timetable'),
      erpFetch<{ homework: typeof homework }>('/api/erp/student/homework'),
      erpFetch<{ materials: typeof materials }>('/api/erp/student/materials'),
      erpFetch<{ schedules: typeof examSchedules }>('/api/erp/student/exams'),
      erpFetch<typeof progress>('/api/erp/student/progress'),
      erpFetch<typeof feesData>('/api/erp/student/fees'),
      erpFetch<{ notices: never[] }>('/api/erp/shared/notices'),
      erpFetch<{ events: never[] }>('/api/erp/shared/calendar'),
      erpFetch<typeof notifData>('/api/erp/shared/notifications'),
    ]);
    setDashboard(d);
    setProfileData(pr);
    setTimetableEntries(tt.entries || []);
    setHomework(hw.homework || []);
    setMaterials(mat.materials || []);
    setExamSchedules(ex.schedules || []);
    setProgress(prog);
    setFeesData(fe);
    setNotices(nt.notices || []);
    setCalendarEvents(cal.events || []);
    setNotifData(nf);
  }, [erpFetch]);

  useEffect(() => {
    if (user?.role === 'student') void loadAll();
  }, [user, loadAll]);

  useEffect(() => {
    if (user?.role === 'student') {
      const q = selectedMonth ? `?month=${encodeURIComponent(selectedMonth)}` : '';
      erpFetch<typeof attData>(`/api/erp/student/attendance${q}`)
        .then((d) => setAttData(d))
        .catch(() => {});
    }
  }, [user, selectedMonth, erpFetch]);

  if (!user) return <Navigate to="/portal/login?role=student" replace />;
  if (user.role !== 'student') return <Navigate to={`/portal/${user.role}`} replace />;

  const handleSubmitHomework = async (hwId: number) => {
    const draft = hwDrafts[hwId] || { text: '', file: null };
    let attachmentFileId: string | undefined;
    if (draft.file) {
      const up = await uploadErpFile(draft.file, { visibility: 'private' });
      attachmentFileId = up.fileId;
    }
    await erpFetch(`/api/erp/student/homework/${hwId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answerText: draft.text, attachmentFileId }),
    });
    await loadAll();
    showToast('Homework submitted to faculty.');
  };

  const navItems: PortalNavItem[] = [
    { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile & Transport', icon: User },
    { id: 'attendance', label: 'Attendance Record', icon: ClipboardList },
    { id: 'timetable', label: 'Class Timetable', icon: Clock },
    { id: 'homework', label: 'Homework & Submissions', icon: BookOpen, badge: dashboard?.pendingHomework.length },
    { id: 'materials', label: 'Study Materials', icon: FolderOpen },
    { id: 'exams', label: 'Exam Date Sheet', icon: Calendar },
    { id: 'results', label: 'Results & Report Card', icon: Award },
    { id: 'fees', label: 'Fee Ledger & Receipts', icon: CreditCard },
    { id: 'notices_calendar', label: 'Notices & Calendar', icon: Megaphone },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
  ];

  return (
    <PortalShell
      portalTitle="Student Portal"
      portalSubtitle={`${schoolProfile.name} · Student Workspace`}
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

      {/* DASHBOARD */}
      {activeTab === 'dashboard' && dashboard && (
        <div className="space-y-6">
          <div className="bg-[#14332B] text-white rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#D8A84E] uppercase tracking-wider font-semibold">
                {dashboard.student.className} {dashboard.student.section} · Roll #{dashboard.student.rollNo}
              </p>
              <h2 className="font-serif text-2xl font-semibold mt-1">Welcome, {dashboard.student.fullName}</h2>
              <p className="text-xs text-slate-300 mt-1">
                Admission No: {dashboard.student.admissionNo} · Class Teacher: {dashboard.student.classTeacherName || 'Assigned Faculty'}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-300">Overall Attendance</div>
              <div className="font-serif text-3xl font-semibold text-[#D8A84E] tabular-nums">
                {dashboard.attendance.percentage}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">Today&apos;s Periods</h3>
              {dashboard.todayTimetable.length === 0 ? (
                <p className="text-xs text-[#4A5A54]">No classes scheduled for today.</p>
              ) : (
                dashboard.todayTimetable.map((p) => (
                  <div key={p.id} className="p-3 bg-[#F7F5F0] rounded flex justify-between text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#14332B]">P{p.period_no} ({p.start_time}–{p.end_time})</span>
                      <span className="ml-2 font-medium">{p.subjectName}</span>
                    </div>
                    <span className="text-[#4A5A54]">{p.teacherName}</span>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#14332B]">Pending Homework ({dashboard.pendingHomework.length})</h3>
              {dashboard.pendingHomework.length === 0 ? (
                <p className="text-xs text-[#4A5A54]">All homework submissions are up to date.</p>
              ) : (
                dashboard.pendingHomework.map((h) => (
                  <div key={h.id} className="p-3 bg-[#F7F5F0] rounded flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[#14332B]">{h.title}</div>
                      <div className="text-[#4A5A54]">{h.subjectName} · Due {h.dueDate}</div>
                    </div>
                    <StatusBadge status={h.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          {progress.latest && (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
              <h3 className="font-serif text-base font-semibold text-[#14332B] mb-4">
                Latest Published Subject Scores — {progress.latest.name}
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={progress.latest.subjects}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" />
                    <XAxis dataKey="subjectName" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="marksObtained" fill="#1D5C48" name="Marks Obtained" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PROFILE & TRANSPORT */}
      {activeTab === 'profile' && profileData.profile && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3 text-sm">
            <h2 className="font-serif text-lg font-semibold text-[#14332B]">Student Academic Profile</h2>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div><dt className="text-[#4A5A54]">Full Name</dt><dd className="font-semibold text-[#14332B]">{profileData.profile.fullName}</dd></div>
              <div><dt className="text-[#4A5A54]">Admission No</dt><dd className="font-mono font-semibold">{profileData.profile.admissionNo}</dd></div>
              <div><dt className="text-[#4A5A54]">Class &amp; Section</dt><dd>{profileData.profile.className} {profileData.profile.section}</dd></div>
              <div><dt className="text-[#4A5A54]">Roll No</dt><dd className="font-mono">{profileData.profile.rollNo}</dd></div>
              <div><dt className="text-[#4A5A54]">Guardian</dt><dd>{profileData.profile.guardianName}</dd></div>
              <div><dt className="text-[#4A5A54]">Guardian Phone</dt><dd className="font-mono">{profileData.profile.guardianPhone}</dd></div>
            </dl>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-semibold text-[#14332B] flex items-center gap-2">
              <Bus className="w-4 h-4 text-[#1D5C48]" />
              School Transport Pass
            </h2>
            {profileData.transport ? (
              <dl className="space-y-2">
                <div><dt className="text-[#4A5A54]">Assigned Route</dt><dd className="font-semibold text-[#14332B]">{profileData.transport.routeCode} — {profileData.transport.routeName}</dd></div>
                <div><dt className="text-[#4A5A54]">Pickup Stop</dt><dd>{profileData.transport.pickupStop}</dd></div>
                <div><dt className="text-[#4A5A54]">Vehicle &amp; Departure</dt><dd className="font-mono">{profileData.transport.vehicleNo} · {profileData.transport.departureTime}</dd></div>
              </dl>
            ) : (
              <p className="text-[#4A5A54]">No school bus route assigned (Self-commute).</p>
            )}
          </div>
        </div>
      )}

      {/* ATTENDANCE */}
      {activeTab === 'attendance' && (
        <AttendancePanel
          overall={attData.overall}
          records={attData.records}
          monthlyTrend={attData.monthlyTrend}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
        />
      )}

      {/* TIMETABLE */}
      {activeTab === 'timetable' && <TimetableGrid entries={timetableEntries} mode="student" />}

      {/* HOMEWORK */}
      {activeTab === 'homework' && (
        <div className="space-y-4">
          {homework.map((h) => {
            const draft = hwDrafts[h.id] || { text: h.answerText || '', file: null };
            return (
              <div key={h.id} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#B8862D] uppercase">{h.subjectName} · {h.teacherName}</div>
                    <h3 className="font-serif text-lg font-semibold text-[#14332B]">{h.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#4A5A54]">Due {h.dueDate}</span>
                    <StatusBadge status={h.status} />
                  </div>
                </div>
                <p className="text-sm text-[#4A5A54] whitespace-pre-line">{h.instructions}</p>
                {h.attachmentFileId && (
                  <button type="button" onClick={() => downloadErpFile(h.attachmentFileId!, h.attachmentName || 'worksheet')} className="inline-flex items-center gap-1 text-[#1D5C48] font-semibold underline">
                    <Download className="w-3.5 h-3.5" /> {h.attachmentName || 'Download Reference Attachment'}
                  </button>
                )}
                {h.teacherFeedback && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-emerald-950">
                    <strong>Teacher Feedback:</strong> {h.teacherFeedback}
                  </div>
                )}
                {h.allowSubmission === 1 && h.status !== 'reviewed' && (
                  <div className="pt-3 border-t border-[#E4DFD4] space-y-2">
                    <textarea
                      rows={2}
                      placeholder="Write your homework answer or submission note..."
                      value={draft.text}
                      onChange={(e) => setHwDrafts({ ...hwDrafts, [h.id]: { ...draft, text: e.target.value } })}
                      className="w-full px-3 py-2 border border-[#D7D1C5] rounded"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input type="file" onChange={(e) => setHwDrafts({ ...hwDrafts, [h.id]: { ...draft, file: e.target.files?.[0] || null } })} />
                      <button type="button" onClick={() => handleSubmitHomework(h.id)} className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">
                        {h.status === 'submitted' || h.status === 'late' ? 'Update Submission' : 'Submit Homework'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* STUDY MATERIALS */}
      {activeTab === 'materials' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.map((m) => (
            <div key={m.id} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2 text-xs">
              <div className="text-[#B8862D] font-semibold uppercase">{m.subjectName} · {m.resourceType}</div>
              <h3 className="font-serif text-lg font-semibold text-[#14332B]">{m.title}</h3>
              {m.chapter && <div className="text-[#4A5A54]">Chapter: {m.chapter}</div>}
              {m.description && <p className="text-[#4A5A54]">{m.description}</p>}
              {m.fileId && (
                <button
                  type="button"
                  onClick={async () => {
                    await erpFetch(`/api/erp/student/materials/${m.id}/access`, { method: 'POST' });
                    await downloadErpFile(m.fileId!, m.fileName || 'study-material');
                  }}
                  className="inline-flex items-center gap-1.5 text-[#1D5C48] font-semibold underline pt-1"
                >
                  <Download className="w-3.5 h-3.5" /> {m.fileName || 'Download Material'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EXAMS */}
      {activeTab === 'exams' && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
          <h2 className="font-serif text-lg font-semibold text-[#14332B] mb-4">Scheduled Examinations</h2>
          {examSchedules.length === 0 ? (
            <p className="text-sm text-[#4A5A54]">No upcoming exam papers scheduled for your class yet.</p>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                  <th className="py-2 px-3">Exam</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD4]">
                {examSchedules.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-semibold text-[#14332B]">{s.examName}</td>
                    <td className="py-2.5 px-3">{s.subjectName}</td>
                    <td className="py-2.5 px-3 font-mono">{s.exam_date}</td>
                    <td className="py-2.5 px-3 font-mono">{s.start_time}–{s.end_time}</td>
                    <td className="py-2.5 px-3">{s.room || 'Assigned Hall'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* RESULTS & REPORT CARD */}
      {activeTab === 'results' && (
        <ResultsAndProgressPanel
          studentInfo={dashboard?.student || { fullName: user.fullName }}
          examResults={progress.examResults}
          remarks={progress.remarks}
        />
      )}

      {/* FEES */}
      {activeTab === 'fees' && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-5">
          <h2 className="font-serif text-lg font-semibold text-[#14332B]">Fee Account &amp; Payment History</h2>
          {!feesData.configured ? (
            <p className="text-sm text-[#4A5A54]">Fee schedule has not been configured for this academic session yet.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                  <div className="text-xs text-[#4A5A54]">Annual Fee ({feesData.academicYear})</div>
                  <div className="font-serif text-2xl font-semibold text-[#14332B] tabular-nums">₹{(feesData.annualFeeAmount || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                  <div className="text-xs text-[#4A5A54]">Total Paid</div>
                  <div className="font-serif text-2xl font-semibold text-emerald-800 tabular-nums">₹{(feesData.paidAmount || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                  <div className="text-xs text-[#4A5A54]">Balance Due ({feesData.dueDate})</div>
                  <div className="font-serif text-2xl font-semibold text-amber-900 tabular-nums">₹{(feesData.outstandingAmount || 0).toLocaleString('en-IN')}</div>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[#14332B]">Receipts</div>
                {(feesData.payments || []).map((p) => (
                  <div key={p.id} className="p-3 bg-[#F7F5F0] rounded flex justify-between">
                    <span className="font-mono font-semibold">{p.receiptNo} · {p.paidOn} ({p.paymentMode})</span>
                    <span className="font-mono text-emerald-800 font-semibold">₹{p.amountPaid.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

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
