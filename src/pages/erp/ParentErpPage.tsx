import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Printer,
  UserCheck,
} from 'lucide-react';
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

interface ChildProfile {
  userId: number;
  fullName: string;
  admissionNo: string;
  rollNo: string;
  className: string;
  section: string;
  relationship: string;
  classTeacherName: string | null;
}

export default function ParentErpPage() {
  const { user, profile, erpFetch, unreadNotifications } = useErpAuth();
  const { schoolProfile } = useSiteData();
  usePageMeta({
    title: `Parent Portal | ${schoolProfile.name}`,
    description: `Parent monitoring and communication portal for ${schoolProfile.name}.`,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 5000);
  };

  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number>(0);

  const [childDash, setChildDash] = useState<{
    child: ChildProfile;
    attendanceOverall: AttendanceSummary;
    recentHomework: { id: number; title: string; dueDate: string; subjectName: string; status: string }[];
    latestResult: ExamResultBundle | null;
    feeSummary: { annualFeeAmount: number; paidAmount: number; outstandingAmount: number; dueDate: string } | null;
  } | null>(null);

  const [selectedMonth, setSelectedMonth] = useState('');
  const [attData, setAttData] = useState<{ overall: AttendanceSummary; records: { id: number; date: string; status: string; remarks: string }[]; monthlyTrend: ({ month: string } & AttendanceSummary)[] }>({
    overall: { total: 0, present: 0, absent: 0, late: 0, halfDay: 0, approvedLeave: 0, percentage: 0 },
    records: [],
    monthlyTrend: [],
  });
  const [homework, setHomework] = useState<{ id: number; title: string; instructions: string; dueDate: string; subjectName: string; teacherName: string; status: string; teacherFeedback: string | null }[]>([]);
  const [perfData, setPerfData] = useState<{ child: ChildProfile | null; examResults: ExamResultBundle[]; remarks: { category: string; remark: string; createdAt: string; teacherName: string }[] }>({
    child: null,
    examResults: [],
    remarks: [],
  });
  const [timetable, setTimetable] = useState<{ entries: TimetableSlotEntry[]; examSchedule: { id: number; examName: string; subjectName: string; exam_date: string; start_time: string; end_time: string }[] }>({
    entries: [],
    examSchedule: [],
  });
  const [materials, setMaterials] = useState<{ id: number; title: string; chapter: string; resourceType: string; subjectName: string; uploadedByName: string }[]>([]);
  const [fees, setFees] = useState<{
    configured: boolean;
    academicYear?: string;
    annualFeeAmount?: number;
    paidAmount?: number;
    outstandingAmount?: number;
    dueDate?: string;
    payments?: { id: number; amountPaid: number; paymentMode: string; receiptNo: string; paidOn: string }[];
  }>({ configured: false });

  const [leaves, setLeaves] = useState<{ id: number; start_date: string; end_date: string; reason: string; status: string; review_note: string }[]>([]);
  const [leaveForm, setLeaveForm] = useState({ startDate: '', endDate: '', reason: '' });

  const [ptmData, setPtmData] = useState<{
    availableSlots: { id: number; teacherName: string; meeting_date: string; start_time: string; end_time: string; location: string }[];
    bookings: { id: number; teacherName: string; meetingDate: string; startTime: string; endTime: string; location: string; status: string; parent_note: string }[];
  }>({ availableSlots: [], bookings: [] });
  const [ptmSlotId, setPtmSlotId] = useState('');
  const [ptmNote, setPtmNote] = useState('');

  const [msgData, setMsgData] = useState<{
    authorisedRecipients: { userId: number; fullName: string; role: string; context: string }[];
    messages: { id: number; senderName: string; recipientName: string; subject: string; body: string; created_at: string }[];
  }>({ authorisedRecipients: [], messages: [] });
  const [msgForm, setMsgForm] = useState({ recipientUserId: '', subject: '', body: '' });

  const [notices, setNotices] = useState<never[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<never[]>([]);
  const [notifData, setNotifData] = useState<{ notifications: never[]; preferences: { inAppEnabled: number; emailEnabled: number; smsEnabled: number; whatsappEnabled: number } }>({
    notifications: [],
    preferences: { inAppEnabled: 1, emailEnabled: 0, smsEnabled: 0, whatsappEnabled: 0 },
  });

  const loadChildrenAndShared = useCallback(async () => {
    const [ch, nt, cal, nf] = await Promise.all([
      erpFetch<{ children: ChildProfile[] }>('/api/erp/parent/children'),
      erpFetch<{ notices: never[] }>('/api/erp/shared/notices'),
      erpFetch<{ events: never[] }>('/api/erp/shared/calendar'),
      erpFetch<typeof notifData>('/api/erp/shared/notifications'),
    ]);
    setChildren(ch.children || []);
    setNotices(nt.notices || []);
    setCalendarEvents(cal.events || []);
    setNotifData(nf);
    if (!selectedChildId && ch.children?.[0]) {
      setSelectedChildId(ch.children[0].userId);
    }
  }, [erpFetch, selectedChildId]);

  const loadChildModules = useCallback(
    async (sid: number) => {
      if (!sid) return;
      const q = selectedMonth ? `?month=${encodeURIComponent(selectedMonth)}` : '';
      const [dash, att, hw, perf, tt, mat, fe, lv, ptm, msg] = await Promise.all([
        erpFetch<NonNullable<typeof childDash>>(`/api/erp/parent/child/${sid}/dashboard`),
        erpFetch<typeof attData>(`/api/erp/parent/child/${sid}/attendance${q}`),
        erpFetch<{ homework: typeof homework }>(`/api/erp/parent/child/${sid}/homework`),
        erpFetch<typeof perfData>(`/api/erp/parent/child/${sid}/performance`),
        erpFetch<typeof timetable>(`/api/erp/parent/child/${sid}/timetable`),
        erpFetch<{ materials: typeof materials }>(`/api/erp/parent/child/${sid}/materials`),
        erpFetch<typeof fees>(`/api/erp/parent/child/${sid}/fees`),
        erpFetch<{ requests: typeof leaves }>(`/api/erp/parent/child/${sid}/leave-requests`),
        erpFetch<typeof ptmData>(`/api/erp/parent/child/${sid}/ptm`),
        erpFetch<typeof msgData>(`/api/erp/parent/child/${sid}/messages`),
      ]);
      setChildDash(dash);
      setAttData(att);
      setHomework(hw.homework || []);
      setPerfData(perf);
      setTimetable(tt);
      setMaterials(mat.materials || []);
      setFees(fe);
      setLeaves(lv.requests || []);
      setPtmData(ptm);
      setMsgData(msg);
    },
    [erpFetch, selectedMonth]
  );

  useEffect(() => {
    if (user?.role === 'parent') void loadChildrenAndShared();
  }, [user, loadChildrenAndShared]);

  useEffect(() => {
    if (user?.role === 'parent' && selectedChildId) {
      void loadChildModules(selectedChildId);
    }
  }, [user, selectedChildId, loadChildModules]);

  if (!user) return <Navigate to="/portal/login?role=parent" replace />;
  if (user.role !== 'parent') return <Navigate to={`/portal/${user.role}`} replace />;

  const activeChild = children.find((c) => c.userId === selectedChildId) || null;

  const printFeeReceipt = (p: { amountPaid: number; paymentMode: string; receiptNo: string; paidOn: string }) => {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=780,height=600');
    if (!win) return;
    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>Fee Receipt ${p.receiptNo} - ${schoolProfile.name}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #14221E; padding: 32px; }
            .box { border: 2px solid #14332B; padding: 28px; max-width: 640px; margin: 0 auto; }
            h1 { margin: 0; color: #14332B; font-size: 22px; }
            .sub { font-size: 12px; color: #4A5A54; margin-top: 4px; }
            .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E4DFD4; font-size: 13px; }
            .btn { margin-top: 20px; padding: 8px 16px; background: #14332B; color: #fff; border: 0; border-radius: 4px; cursor: pointer; }
            @media print { .btn { display: none; } }
          </style>
        </head>
        <body>
          <div class="box">
            <h1>${schoolProfile.name}</h1>
            <div class="sub">${schoolProfile.campusAddress} · Official Fee Payment Receipt</div>
            <hr style="margin:16px 0; border:0; border-top:1px solid #B8862D;" />
            <div class="row"><span>Receipt No.</span><strong>${p.receiptNo}</strong></div>
            <div class="row"><span>Student Name</span><strong>${activeChild?.fullName || ''}</strong></div>
            <div class="row"><span>Admission No. &amp; Class</span><span>${activeChild?.admissionNo || ''} · ${activeChild?.className || ''} ${activeChild?.section || ''}</span></div>
            <div class="row"><span>Payment Date</span><span>${p.paidOn}</span></div>
            <div class="row"><span>Payment Mode</span><span>${p.paymentMode}</span></div>
            <div class="row"><span>Amount Received</span><strong>₹${p.amountPaid.toLocaleString('en-IN')}</strong></div>
            <button class="btn" onclick="window.print()">Print / Save PDF Receipt</button>
          </div>
        </body>
      </html>`);
    win.document.close();
  };

  const navItems: PortalNavItem[] = [
    { id: 'dashboard', label: 'Family Overview', icon: LayoutDashboard },
    { id: 'attendance', label: 'Child Attendance', icon: ClipboardList },
    { id: 'homework', label: 'Homework Progress', icon: BookOpen },
    { id: 'performance', label: 'Marks & Report Cards', icon: Award },
    { id: 'timetable', label: 'Timetable & Exams', icon: Clock },
    { id: 'materials', label: 'Study Materials', icon: FolderOpen },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
    { id: 'leaves', label: 'Leave Requests', icon: FileText },
    { id: 'ptm_messages', label: 'PTM & Faculty Messages', icon: MessageSquare },
    { id: 'notices_calendar', label: 'Notices & Calendar', icon: Megaphone },
    { id: 'profile', label: 'Parent Profile', icon: UserCheck },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
  ];

  const childSwitcher = children.length > 0 && (
    <select
      value={selectedChildId}
      onChange={(e) => setSelectedChildId(Number(e.target.value))}
      aria-label="Select Child"
      className="px-3 py-1.5 text-xs font-medium border border-[#D7D1C5] rounded-md bg-white text-[#14332B]"
    >
      {children.map((c) => (
        <option key={c.userId} value={c.userId}>
          {c.fullName} ({c.className} {c.section})
        </option>
      ))}
    </select>
  );

  return (
    <PortalShell
      portalTitle="Parent Portal"
      portalSubtitle={`${schoolProfile.name} · Family Companion`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerExtra={childSwitcher}
    >
      {toast && (
        <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {children.length === 0 ? (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-center text-sm text-[#4A5A54]">
          No student profiles are linked to your Parent account yet. Please contact School Administration to link your child.
        </div>
      ) : (
        <>
          {/* DASHBOARD */}
          {activeTab === 'dashboard' && childDash && (
            <div className="space-y-6">
              <div className="bg-[#14332B] text-white rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8A84E]">
                    Monitoring Child · {childDash.child.className} {childDash.child.section}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold mt-1">{childDash.child.fullName}</h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Admission No: {childDash.child.admissionNo} · Roll #{childDash.child.rollNo} · Class Teacher:{' '}
                    {childDash.child.classTeacherName || 'Assigned Faculty'}
                  </p>
                </div>
                <div className="flex gap-6 text-right">
                  <div>
                    <div className="text-xs text-slate-300">Attendance</div>
                    <div className="font-serif text-2xl font-semibold text-[#D8A84E] tabular-nums">
                      {childDash.attendanceOverall.percentage}%
                    </div>
                  </div>
                  {childDash.feeSummary && (
                    <div>
                      <div className="text-xs text-slate-300">Fee Balance</div>
                      <div className="font-serif text-2xl font-semibold text-white tabular-nums">
                        ₹{childDash.feeSummary.outstandingAmount.toLocaleString('en-IN')}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
                  <h3 className="font-serif text-base font-semibold text-[#14332B]">Recent Homework</h3>
                  {childDash.recentHomework.map((h) => (
                    <div key={h.id} className="p-3 bg-[#F7F5F0] rounded flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-[#14332B]">{h.title}</div>
                        <div className="text-[#4A5A54]">{h.subjectName} · Due {h.dueDate}</div>
                      </div>
                      <StatusBadge status={h.status} />
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
                  <h3 className="font-serif text-base font-semibold text-[#14332B]">Latest Academic Summary</h3>
                  {childDash.latestResult ? (
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between font-semibold text-[#14332B]">
                        <span>{childDash.latestResult.name}</span>
                        <span className="text-[#1D5C48] tabular-nums">
                          {childDash.latestResult.percentage}% ({childDash.latestResult.overallGrade})
                        </span>
                      </div>
                      {childDash.latestResult.subjects.map((s) => (
                        <div key={s.subjectId} className="flex justify-between p-2 bg-[#F7F5F0] rounded">
                          <span>{s.subjectName}</span>
                          <span className="font-mono tabular-nums">{s.marksObtained}/{s.maxMarks} ({s.grade})</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#4A5A54]">No published examination results available yet.</p>
                  )}
                </div>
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

          {/* HOMEWORK */}
          {activeTab === 'homework' && (
            <div className="space-y-3">
              {homework.map((h) => (
                <div key={h.id} className="bg-white border border-[#E4DFD4] rounded-md p-5 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-[#B8862D] uppercase">{h.subjectName} · {h.teacherName}</span>
                    <StatusBadge status={h.status} />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B]">{h.title}</h3>
                  <p className="text-sm text-[#4A5A54]">{h.instructions}</p>
                  <div className="text-[#4A5A54] font-mono">Due Date: {h.dueDate}</div>
                  {h.teacherFeedback && <div className="p-2 bg-emerald-50 rounded text-emerald-950">Feedback: {h.teacherFeedback}</div>}
                </div>
              ))}
            </div>
          )}

          {/* PERFORMANCE & REPORT CARD */}
          {activeTab === 'performance' && (
            <ResultsAndProgressPanel
              studentInfo={activeChild || { fullName: '' }}
              examResults={perfData.examResults}
              remarks={perfData.remarks}
            />
          )}

          {/* TIMETABLE & EXAM SCHEDULE */}
          {activeTab === 'timetable' && (
            <div className="space-y-6">
              <TimetableGrid entries={timetable.entries} mode="student" />
              {timetable.examSchedule.length > 0 && (
                <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
                  <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Exam Schedule</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {timetable.examSchedule.map((es) => (
                      <div key={es.id} className="p-3 bg-[#F7F5F0] rounded flex justify-between">
                        <span><strong>{es.subjectName}</strong> ({es.examName})</span>
                        <span className="font-mono">{es.exam_date} · {es.start_time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STUDY MATERIALS */}
          {activeTab === 'materials' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {materials.map((m) => (
                <div key={m.id} className="bg-white border border-[#E4DFD4] rounded-md p-5 text-xs space-y-1">
                  <div className="text-[#B8862D] font-semibold uppercase">{m.subjectName} · {m.resourceType}</div>
                  <div className="font-serif text-lg font-semibold text-[#14332B]">{m.title}</div>
                  <div className="text-[#4A5A54]">By {m.uploadedByName} {m.chapter ? `· ${m.chapter}` : ''}</div>
                </div>
              ))}
            </div>
          )}

          {/* FEES & RECEIPTS */}
          {activeTab === 'fees' && (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-5">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Fee Schedule &amp; Receipts — {activeChild?.fullName}</h2>
              {!fees.configured ? (
                <p className="text-sm text-[#4A5A54]">Fee ledger not yet configured for this child.</p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                      <div className="text-xs text-[#4A5A54]">Annual Fee ({fees.academicYear})</div>
                      <div className="font-serif text-2xl font-semibold text-[#14332B] tabular-nums">₹{(fees.annualFeeAmount || 0).toLocaleString('en-IN')}</div>
                    </div>
                    <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                      <div className="text-xs text-[#4A5A54]">Amount Paid</div>
                      <div className="font-serif text-2xl font-semibold text-emerald-800 tabular-nums">₹{(fees.paidAmount || 0).toLocaleString('en-IN')}</div>
                    </div>
                    <div className="p-4 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                      <div className="text-xs text-[#4A5A54]">Balance Due ({fees.dueDate})</div>
                      <div className="font-serif text-2xl font-semibold text-amber-900 tabular-nums">₹{(fees.outstandingAmount || 0).toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    {(fees.payments || []).map((p) => (
                      <div key={p.id} className="p-3 bg-[#F7F5F0] rounded flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-[#14332B]">{p.receiptNo}</span> · {p.paidOn} · {p.paymentMode}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold text-emerald-800">₹{p.amountPaid.toLocaleString('en-IN')}</span>
                          <button
                            type="button"
                            onClick={() => printFeeReceipt(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#14332B] text-white rounded"
                          >
                            <Printer className="w-3 h-3" /> Receipt
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* LEAVE REQUESTS */}
          {activeTab === 'leaves' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await erpFetch(`/api/erp/parent/child/${selectedChildId}/leave-requests`, {
                    method: 'POST',
                    body: JSON.stringify(leaveForm),
                  });
                  setLeaveForm({ startDate: '', endDate: '', reason: '' });
                  await loadChildModules(selectedChildId);
                  showToast('Leave request submitted.');
                }}
                className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs h-fit"
              >
                <h2 className="font-serif text-lg font-semibold text-[#14332B]">Submit Student Leave Application</h2>
                <div className="grid grid-cols-2 gap-2">
                  <input required type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                  <input required type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="px-2.5 py-2 border border-[#D7D1C5] rounded" />
                </div>
                <textarea required rows={3} placeholder="Reason for leave" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
                <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Submit Leave Request</button>
              </form>

              <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-2.5 text-xs">
                <h3 className="font-serif text-base font-semibold text-[#14332B]">Submitted Leave Requests ({leaves.length})</h3>
                {leaves.map((l) => (
                  <div key={l.id} className="p-3 bg-[#F7F5F0] rounded space-y-1">
                    <div className="flex justify-between">
                      <span className="font-mono font-semibold">{l.start_date} → {l.end_date}</span>
                      <StatusBadge status={l.status} />
                    </div>
                    <p className="text-[#4A5A54]">{l.reason}</p>
                    {l.review_note && <p className="text-[#1D5C48]">Note: {l.review_note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PTM & MESSAGES */}
          {activeTab === 'ptm_messages' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4 text-xs">
                <h2 className="font-serif text-lg font-semibold text-[#14332B]">Book Parent-Teacher Meeting</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await erpFetch(`/api/erp/parent/child/${selectedChildId}/ptm`, {
                      method: 'POST',
                      body: JSON.stringify({ slotId: Number(ptmSlotId), parentNote: ptmNote }),
                    });
                    setPtmSlotId('');
                    setPtmNote('');
                    await loadChildModules(selectedChildId);
                    showToast('PTM slot requested.');
                  }}
                  className="space-y-2.5 pb-3 border-b border-[#E4DFD4]"
                >
                  <select required value={ptmSlotId} onChange={(e) => setPtmSlotId(e.target.value)} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                    <option value="">Select Available PTM Slot</option>
                    {ptmData.availableSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.meeting_date} · {s.start_time}–{s.end_time} · {s.teacherName} ({s.location})
                      </option>
                    ))}
                  </select>
                  <input placeholder="Discussion topic (optional)" value={ptmNote} onChange={(e) => setPtmNote(e.target.value)} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
                  <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Request Meeting Slot</button>
                </form>

                <div className="space-y-2">
                  <div className="font-semibold text-[#14332B]">My Bookings</div>
                  {ptmData.bookings.map((b) => (
                    <div key={b.id} className="p-2.5 bg-[#F7F5F0] rounded flex justify-between items-center">
                      <div>
                        <div className="font-semibold">{b.teacherName} · {b.meetingDate}</div>
                        <div className="text-[#4A5A54]">{b.startTime}–{b.endTime} · {b.location}</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4 text-xs">
                <h2 className="font-serif text-lg font-semibold text-[#14332B]">Message Assigned Faculty or Office</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await erpFetch(`/api/erp/parent/child/${selectedChildId}/messages`, {
                      method: 'POST',
                      body: JSON.stringify(msgForm),
                    });
                    setMsgForm({ recipientUserId: '', subject: '', body: '' });
                    await loadChildModules(selectedChildId);
                    showToast('Message sent.');
                  }}
                  className="space-y-2.5 pb-3 border-b border-[#E4DFD4]"
                >
                  <select required value={msgForm.recipientUserId} onChange={(e) => setMsgForm({ ...msgForm, recipientUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
                    <option value="">Select Recipient</option>
                    {msgData.authorisedRecipients.map((r) => (
                      <option key={`${r.userId}-${r.context}`} value={r.userId}>{r.fullName} ({r.context})</option>
                    ))}
                  </select>
                  <input required placeholder="Subject" value={msgForm.subject} onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
                  <textarea required rows={2} placeholder="Message" value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
                  <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Send Message</button>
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

          {/* NOTICES & CALENDAR */}
          {activeTab === 'notices_calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <NoticesPanel notices={notices} />
              <CalendarPanel events={calendarEvents} />
            </div>
          )}

          {/* PROFILE */}
          {activeTab === 'profile' && (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-4">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Parent Account Details</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div><dt className="text-[#4A5A54]">Name</dt><dd className="font-semibold text-[#14332B]">{user.fullName}</dd></div>
                <div><dt className="text-[#4A5A54]">Username</dt><dd className="font-mono">{user.username}</dd></div>
                <div><dt className="text-[#4A5A54]">Phone</dt><dd className="font-mono">{String(profile?.phone || '—')}</dd></div>
                <div><dt className="text-[#4A5A54]">Email</dt><dd>{String(profile?.email || '—')}</dd></div>
              </dl>
              <div className="pt-4 border-t border-[#E4DFD4]">
                <h3 className="font-semibold text-xs text-[#14332B] mb-2">Linked Children ({children.length})</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {children.map((c) => (
                    <div key={c.userId} className="p-3 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                      <div className="font-semibold text-[#14332B]">{c.fullName}</div>
                      <div className="text-[#4A5A54]">{c.className} {c.section} · {c.admissionNo}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && <NotificationsPanel data={notifData} onRefresh={loadChildrenAndShared} />}
        </>
      )}
    </PortalShell>
  );
}
