import { useState } from 'react';
import { Calendar, CheckCircle2, Download, Printer } from 'lucide-react';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';

export function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toLowerCase();
  let cls = 'bg-[#F7F5F0] text-[#4A5A54] border-[#E4DFD4]';
  if (['present', 'approved', 'reviewed', 'confirmed', 'completed', 'active', 'admitted', 'published'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (['absent', 'rejected', 'resubmission_required', 'cancelled', 'inactive'].includes(s)) {
    cls = 'bg-red-50 text-red-800 border-red-200';
  } else if (['late', 'pending', 'submitted', 'in_progress', 'interaction_scheduled', 'contacted', 'issued'].includes(s)) {
    cls = 'bg-amber-50 text-amber-900 border-amber-200';
  }
  return (
    <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded border whitespace-nowrap ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  approvedLeave: number;
  percentage: number;
}

export function AttendancePanel({
  overall,
  records,
  monthlyTrend,
  selectedMonth,
  onMonthChange,
}: {
  overall: AttendanceSummary;
  records: { id: number; date: string; status: string; remarks: string }[];
  monthlyTrend: ({ month: string } & AttendanceSummary)[];
  selectedMonth: string;
  onMonthChange: (m: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Attendance %', value: `${overall.percentage}%` },
          { label: 'Working Days', value: overall.total },
          { label: 'Present', value: overall.present },
          { label: 'Absent', value: overall.absent },
          { label: 'Late', value: overall.late },
          { label: 'Approved Leave', value: overall.approvedLeave },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#E4DFD4] rounded-md p-4">
            <div className="text-xs text-[#4A5A54]">{card.label}</div>
            <div className="mt-1 font-serif text-2xl font-semibold text-[#14332B] tabular-nums">{card.value}</div>
          </div>
        ))}
      </div>

      {monthlyTrend.length > 0 && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
          <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Monthly Summary</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {monthlyTrend.map((m) => (
              <div key={m.month} className="p-3 bg-[#F7F5F0] rounded-md border border-[#E4DFD4] text-xs">
                <div className="font-mono font-semibold text-[#14332B]">{m.month}</div>
                <div className="mt-1 text-lg font-serif font-semibold text-[#1D5C48] tabular-nums">{m.percentage}%</div>
                <div className="text-[#4A5A54] tabular-nums">
                  P: {m.present} · A: {m.absent} · L: {m.late}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Daily Attendance Log</h3>
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="px-3 py-1.5 text-xs border border-[#D7D1C5] rounded-md"
            />
            {selectedMonth && (
              <button
                type="button"
                onClick={() => onMonthChange('')}
                className="text-xs text-[#1D5C48] hover:underline"
              >
                All Months
              </button>
            )}
          </div>
        </div>

        {records.length === 0 ? (
          <p className="text-sm text-[#4A5A54]">No attendance entries found for the selected filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD4]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{r.date}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2.5 px-3 text-[#4A5A54]">{r.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const DAYS = [
  { id: 1, label: 'Monday' },
  { id: 2, label: 'Tuesday' },
  { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' },
  { id: 5, label: 'Friday' },
  { id: 6, label: 'Saturday' },
];

export interface TimetableSlotEntry {
  id: number;
  day_of_week: number;
  period_no: number;
  start_time: string;
  end_time: string;
  subjectName: string;
  teacherName?: string | null;
  className?: string;
  section?: string;
  room?: string;
}

export function TimetableGrid({
  entries,
  mode = 'student',
}: {
  entries: TimetableSlotEntry[];
  mode?: 'student' | 'teacher';
}) {
  if (entries.length === 0) {
    return (
      <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-center text-sm text-[#4A5A54]">
        No published timetable slots yet. Administrators can generate and publish schedules in Admin ERP → Timetable Generator.
      </div>
    );
  }

  const periodNumbers = Array.from(new Set(entries.map((e) => e.period_no))).sort((a, b) => a - b);

  return (
    <div className="bg-white border border-[#E4DFD4] rounded-md overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs min-w-[760px]">
        <thead>
          <tr className="bg-[#14332B] text-white">
            <th className="py-3 px-4 w-28">Period</th>
            {DAYS.map((d) => (
              <th key={d.id} className="py-3 px-3">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E4DFD4]">
          {periodNumbers.map((pNo) => {
            const sample = entries.find((e) => e.period_no === pNo);
            return (
              <tr key={pNo} className="align-top">
                <td className="py-3 px-4 bg-[#F7F5F0] font-mono">
                  <div className="font-semibold text-[#14332B]">P{pNo}</div>
                  {sample && (
                    <div className="text-[10px] text-[#4A5A54] tabular-nums">
                      {sample.start_time}–{sample.end_time}
                    </div>
                  )}
                </td>
                {DAYS.map((d) => {
                  const slot = entries.find((e) => e.day_of_week === d.id && e.period_no === pNo);
                  return (
                    <td key={d.id} className="py-2.5 px-3 border-l border-[#E4DFD4]">
                      {slot ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#14332B]">{slot.subjectName}</div>
                          <div className="text-[11px] text-[#4A5A54]">
                            {mode === 'teacher'
                              ? `${slot.className || ''} ${slot.section || ''}`.trim()
                              : slot.teacherName || 'Faculty'}
                          </div>
                          {slot.room && <div className="text-[10px] font-mono text-[#B8862D]">{slot.room}</div>}
                        </div>
                      ) : (
                        <span className="text-[#4A5A54]/50">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function NoticesPanel({
  notices,
}: {
  notices: {
    id: number;
    title: string;
    category: string;
    audience: string;
    body: string;
    authorName: string;
    createdAt: string;
    attachmentFileId?: string | null;
    attachmentName?: string | null;
  }[];
}) {
  const { downloadErpFile } = useErpAuth();

  if (notices.length === 0) {
    return (
      <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-center text-sm text-[#4A5A54]">
        No portal notices posted yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notices.map((n) => (
        <article key={n.id} className="bg-white border border-[#E4DFD4] rounded-md p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider text-[#B8862D]">{n.category}</span>
            <span className="text-[#4A5A54] font-mono">{n.createdAt.slice(0, 10)} · Audience: {n.audience}</span>
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#14332B]">{n.title}</h3>
          <p className="mt-2 text-sm text-[#4A5A54] whitespace-pre-line leading-relaxed">{n.body}</p>
          <div className="mt-4 pt-3 border-t border-[#E4DFD4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5A54]">
            <span>Posted by {n.authorName}</span>
            {n.attachmentFileId && (
              <button
                type="button"
                onClick={() => downloadErpFile(n.attachmentFileId!, n.attachmentName || 'notice-attachment')}
                className="inline-flex items-center gap-1.5 text-[#1D5C48] font-semibold hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                {n.attachmentName || 'Download Attachment'}
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

export function CalendarPanel({
  events,
}: {
  events: { id: number; title: string; eventDate: string; endDate?: string; category: string; description: string }[];
}) {
  if (events.length === 0) {
    return (
      <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-center text-sm text-[#4A5A54]">
        No academic calendar events scheduled yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {events.map((ev) => (
        <div key={ev.id} className="bg-white border border-[#E4DFD4] rounded-md p-5 flex items-start gap-4">
          <div className="w-12 h-12 rounded-md bg-[#14332B] text-white flex flex-col items-center justify-center shrink-0">
            <Calendar className="w-4 h-4 text-[#D8A84E]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#B8862D]">{ev.category}</div>
            <h3 className="font-serif text-base font-semibold text-[#14332B] mt-0.5">{ev.title}</h3>
            <div className="text-xs font-mono text-[#1D5C48] mt-1 tabular-nums">
              {ev.eventDate}
              {ev.endDate && ev.endDate !== ev.eventDate ? ` → ${ev.endDate}` : ''}
            </div>
            {ev.description && <p className="mt-2 text-xs text-[#4A5A54]">{ev.description}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsPanel({
  data,
  onRefresh,
}: {
  data: {
    notifications: { id: number; type: string; title: string; message: string; isRead: number; createdAt: string }[];
    preferences: { inAppEnabled: number; emailEnabled: number; smsEnabled: number; whatsappEnabled: number };
  };
  onRefresh: () => Promise<void>;
}) {
  const { erpFetch, refreshUnreadCount } = useErpAuth();
  const [savingPref, setSavingPref] = useState(false);

  const markRead = async (id: number) => {
    await erpFetch(`/api/erp/shared/notifications/${id}/read`, { method: 'PATCH' });
    await onRefresh();
    await refreshUnreadCount();
  };

  const markAll = async () => {
    await erpFetch('/api/erp/shared/notifications/read-all', { method: 'POST' });
    await onRefresh();
    await refreshUnreadCount();
  };

  const togglePref = async (key: 'inAppEnabled' | 'emailEnabled' | 'smsEnabled' | 'whatsappEnabled', nextVal: boolean) => {
    setSavingPref(true);
    try {
      await erpFetch('/api/erp/shared/notification-preferences', {
        method: 'PUT',
        body: JSON.stringify({ ...data.preferences, [key]: nextVal }),
      });
      await onRefresh();
    } finally {
      setSavingPref(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
        <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Alert Channels</h3>
        <div className="flex flex-wrap gap-5 text-xs">
          {[
            { key: 'inAppEnabled' as const, label: 'Portal Alerts (Always Active)' },
            { key: 'emailEnabled' as const, label: 'Email Digests' },
            { key: 'smsEnabled' as const, label: 'SMS Alerts' },
          ].map((item) => (
            <label key={item.key} className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                disabled={savingPref}
                checked={Boolean(data.preferences[item.key])}
                onChange={(e) => togglePref(item.key, e.target.checked)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Recent Notifications</h3>
          <button
            type="button"
            onClick={markAll}
            className="text-xs font-semibold text-[#1D5C48] hover:underline"
          >
            Mark All Read
          </button>
        </div>
        {data.notifications.length === 0 ? (
          <p className="text-sm text-[#4A5A54]">No notifications recorded.</p>
        ) : (
          <div className="divide-y divide-[#E4DFD4]">
            {data.notifications.map((n) => (
              <div key={n.id} className={`py-3 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-70' : ''}`}>
                <div>
                  <div className="text-sm font-semibold text-[#14332B]">{n.title}</div>
                  <p className="text-xs text-[#4A5A54] mt-0.5">{n.message}</p>
                  <span className="text-[11px] font-mono text-[#4A5A54]">{n.createdAt}</span>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D5C48] shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ExamResultBundle {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  academicYear: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  subjects: {
    subjectId: number;
    subjectName: string;
    subjectCode: string;
    marksObtained: number;
    maxMarks: number;
    grade: string;
    teacherRemark: string;
  }[];
}

export function ResultsAndProgressPanel({
  studentInfo,
  examResults,
  remarks = [],
}: {
  studentInfo: { fullName?: string; admissionNo?: string; rollNo?: string; className?: string; section?: string };
  examResults: ExamResultBundle[];
  remarks?: { category: string; remark: string; createdAt: string; teacherName: string }[];
}) {
  const { schoolProfile } = useSiteData();

  const printReportCard = (exam: ExamResultBundle) => {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=900,height=720');
    if (!win) return;
    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>Report Card - ${studentInfo.fullName} - ${exam.name}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #14221E; padding: 32px; }
            .card { border: 2px solid #14332B; padding: 28px; max-width: 800px; margin: 0 auto; }
            .hdr { text-align: center; border-bottom: 2px solid #B8862D; padding-bottom: 14px; margin-bottom: 18px; }
            .hdr h1 { margin: 0; color: #14332B; font-size: 24px; }
            .hdr p { margin: 4px 0 0; font-size: 12px; color: #4A5A54; }
            .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px; margin-bottom: 18px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border: 1px solid #D7D1C5; padding: 9px 10px; text-align: left; }
            th { background: #14332B; color: #fff; }
            .summary { margin-top: 16px; display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; padding: 10px; background: #F7F5F0; }
            .sigs { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; }
            .btn { margin-top: 20px; padding: 8px 16px; background: #14332B; color: #fff; border: 0; border-radius: 4px; cursor: pointer; }
            @media print { .btn { display: none; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="hdr">
              <h1>${schoolProfile.name}</h1>
              <p>${schoolProfile.campusAddress}</p>
              <p style="font-weight:bold; margin-top:8px; color:#14332B;">OFFICIAL STATEMENT OF MARKS · ${exam.name.toUpperCase()} (${exam.academicYear})</p>
            </div>
            <div class="meta">
              <div><strong>Student Name:</strong> ${studentInfo.fullName || ''}</div>
              <div><strong>Admission No.:</strong> ${studentInfo.admissionNo || ''}</div>
              <div><strong>Class &amp; Section:</strong> ${studentInfo.className || ''} ${studentInfo.section || ''}</div>
              <div><strong>Roll No.:</strong> ${studentInfo.rollNo || ''}</div>
            </div>
            <table>
              <thead>
                <tr><th>Subject</th><th>Code</th><th>Marks Obtained</th><th>Max Marks</th><th>Grade</th><th>Faculty Remark</th></tr>
              </thead>
              <tbody>
                ${exam.subjects
                  .map(
                    (s) =>
                      `<tr><td>${s.subjectName}</td><td>${s.subjectCode}</td><td>${s.marksObtained}</td><td>${s.maxMarks}</td><td>${s.grade}</td><td>${s.teacherRemark || '—'}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
            <div class="summary">
              <span>Grand Total: ${exam.totalObtained} / ${exam.totalMax}</span>
              <span>Percentage: ${exam.percentage}%</span>
              <span>Overall Grade: ${exam.overallGrade}</span>
            </div>
            <div class="sigs">
              <span>Class Teacher</span>
              <span>Examination Coordinator</span>
              <span>Principal (${schoolProfile.principalName})</span>
            </div>
            <button class="btn" onclick="window.print()">Print / Save PDF Report Card</button>
          </div>
        </body>
      </html>`);
    win.document.close();
  };

  return (
    <div className="space-y-6">
      {examResults.length === 0 ? (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-center text-sm text-[#4A5A54]">
          No published examination results available yet.
        </div>
      ) : (
        examResults.map((exam) => (
          <div key={exam.id} className="bg-white border border-[#E4DFD4] rounded-md overflow-hidden">
            <div className="px-6 py-4 bg-[#14332B] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-semibold">{exam.name}</h3>
                <p className="text-xs text-slate-300">
                  {exam.academicYear} · {exam.startDate} to {exam.endDate}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right text-xs">
                  <div className="font-mono text-[#D8A84E] text-sm font-semibold tabular-nums">
                    {exam.percentage}% ({exam.overallGrade})
                  </div>
                  <div className="tabular-nums">
                    {exam.totalObtained} / {exam.totalMax}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => printReportCard(exam)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#B8862D] hover:bg-[#9E7022] text-white text-xs font-semibold rounded-md whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Report Card
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-[#4A5A54] uppercase tracking-wider">
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Obtained</th>
                    <th className="py-2.5 px-4">Max</th>
                    <th className="py-2.5 px-4">Grade</th>
                    <th className="py-2.5 px-4">Teacher Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {exam.subjects.map((s) => (
                    <tr key={s.subjectId}>
                      <td className="py-2.5 px-4 font-semibold text-[#14332B]">{s.subjectName}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{s.marksObtained}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{s.maxMarks}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#1D5C48]">{s.grade}</td>
                      <td className="py-2.5 px-4 text-[#4A5A54]">{s.teacherRemark || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      {remarks.length > 0 && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
          <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Faculty Remarks &amp; Observations</h3>
          <div className="space-y-3">
            {remarks.map((r, i) => (
              <div key={i} className="p-3 bg-[#F7F5F0] rounded-md border border-[#E4DFD4] text-xs">
                <div className="flex justify-between font-semibold text-[#14332B]">
                  <span>{r.category}</span>
                  <span className="font-mono text-[#4A5A54]">{r.createdAt.slice(0, 10)}</span>
                </div>
                <p className="mt-1 text-[#14221E]">{r.remark}</p>
                <div className="mt-1 text-[#4A5A54]">By {r.teacherName}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
