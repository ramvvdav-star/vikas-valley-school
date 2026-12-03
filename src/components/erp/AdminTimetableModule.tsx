import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Sparkles, Trash2 } from 'lucide-react';
import { useErpAuth } from '../../context/ErpAuthContext';
import { TimetableGrid, TimetableSlotEntry } from './SharedWidgets';

interface TeacherOption {
  userId: number;
  fullName: string;
}

interface RequirementRow {
  id: number;
  class_id: number;
  subject_id: number;
  periods_per_week: number;
  preferred_teacher_user_id: number | null;
  className: string;
  section: string;
  subjectName: string;
  teacherName: string | null;
}

interface PeriodScheduleItem {
  periodNo: number;
  startTime: string;
  endTime: string;
  isBreak?: boolean;
  breakLabel?: string;
}

export function AdminTimetableModule({
  teachers,
  onToast,
}: {
  teachers: TeacherOption[];
  onToast: (msg: string) => void;
}) {
  const { catalog, erpFetch } = useErpAuth();
  const classes = catalog?.classes || [];
  const subjects = catalog?.subjects || [];

  const [selectedClassId, setSelectedClassId] = useState<number>(classes[0]?.id || 0);
  const [entries, setEntries] = useState<TimetableSlotEntry[]>([]);
  const [conflicts, setConflicts] = useState<{ type: string; detail: string }[]>([]);
  const [periodSchedule, setPeriodSchedule] = useState<PeriodScheduleItem[]>([]);
  const [requirements, setRequirements] = useState<RequirementRow[]>([]);
  const [availability, setAvailability] = useState<{ teacherUserId: number; dayOfWeek: number; periodNo: number; isAvailable: number }[]>([]);

  const [settingsForm, setSettingsForm] = useState({
    periodsPerDay: 8,
    workingDays: 6,
    schoolStartTime: '08:00',
    periodDurationMin: 40,
    breakAfterPeriod: 4,
    breakLabel: 'Lunch Break',
    breakDurationMin: 30,
  });

  const [reqForm, setReqForm] = useState({
    classId: classes[0]?.id || 0,
    subjectId: subjects[0]?.id || 0,
    periodsPerWeek: 5,
    preferredTeacherUserId: '',
  });

  const [slotForm, setSlotForm] = useState({
    dayOfWeek: 1,
    periodNo: 1,
    subjectId: subjects[0]?.id || 0,
    teacherUserId: '',
    startTime: '08:00',
    endTime: '08:40',
    room: 'Room 101',
  });

  const [availTeacherId, setAvailTeacherId] = useState<number>(teachers[0]?.userId || 0);
  const [genReport, setGenReport] = useState<{
    placedPeriods: number;
    requestedPeriods: number;
    warnings: string[];
  } | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!selectedClassId && classes[0]?.id) setSelectedClassId(classes[0].id);
    if (!reqForm.classId && classes[0]?.id) setReqForm((p) => ({ ...p, classId: classes[0].id }));
    if (!reqForm.subjectId && subjects[0]?.id) setReqForm((p) => ({ ...p, subjectId: subjects[0].id }));
    if (!slotForm.subjectId && subjects[0]?.id) setSlotForm((p) => ({ ...p, subjectId: subjects[0].id }));
  }, [classes, subjects, selectedClassId, reqForm.classId, reqForm.subjectId, slotForm.subjectId]);

  useEffect(() => {
    if (!availTeacherId && teachers[0]?.userId) setAvailTeacherId(teachers[0].userId);
  }, [teachers, availTeacherId]);

  const loadTimetableMeta = useCallback(async () => {
    const data = await erpFetch<{
      settings: {
        periodsPerDay: number;
        workingDays: number;
        schoolStartTime: string;
        periodDurationMin: number;
        breaks: { afterPeriod: number; label: string; durationMin: number }[];
      };
      periodSchedule: PeriodScheduleItem[];
      requirements: RequirementRow[];
      availability: { teacherUserId: number; dayOfWeek: number; periodNo: number; isAvailable: number }[];
    }>('/api/erp/admin/timetable/settings');
    setPeriodSchedule(data.periodSchedule || []);
    setRequirements(data.requirements || []);
    setAvailability(data.availability || []);
    const firstBreak = data.settings.breaks?.[0] || { afterPeriod: 4, label: 'Lunch Break', durationMin: 30 };
    setSettingsForm({
      periodsPerDay: data.settings.periodsPerDay,
      workingDays: data.settings.workingDays,
      schoolStartTime: data.settings.schoolStartTime,
      periodDurationMin: data.settings.periodDurationMin,
      breakAfterPeriod: firstBreak.afterPeriod,
      breakLabel: firstBreak.label,
      breakDurationMin: firstBreak.durationMin,
    });
  }, [erpFetch]);

  const loadClassTimetable = useCallback(
    async (cid: number) => {
      if (!cid) return;
      const data = await erpFetch<{ entries: TimetableSlotEntry[]; conflicts: { type: string; detail: string }[] }>(
        `/api/erp/admin/timetable?classId=${cid}`
      );
      setEntries(data.entries || []);
      setConflicts(data.conflicts || []);
    },
    [erpFetch]
  );

  useEffect(() => {
    void loadTimetableMeta();
  }, [loadTimetableMeta]);

  useEffect(() => {
    if (selectedClassId) void loadClassTimetable(selectedClassId);
  }, [selectedClassId, loadClassTimetable]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/timetable/settings', {
      method: 'PUT',
      body: JSON.stringify({
        periodsPerDay: Number(settingsForm.periodsPerDay),
        workingDays: Number(settingsForm.workingDays),
        schoolStartTime: settingsForm.schoolStartTime,
        periodDurationMin: Number(settingsForm.periodDurationMin),
        breaks: [
          {
            afterPeriod: Number(settingsForm.breakAfterPeriod),
            label: settingsForm.breakLabel,
            durationMin: Number(settingsForm.breakDurationMin),
          },
        ],
      }),
    });
    await loadTimetableMeta();
    onToast('Bell timings & break configuration saved.');
  };

  const handleSaveReq = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/timetable/requirements', {
      method: 'PUT',
      body: JSON.stringify({
        classId: Number(reqForm.classId),
        subjectId: Number(reqForm.subjectId),
        periodsPerWeek: Number(reqForm.periodsPerWeek),
        preferredTeacherUserId: reqForm.preferredTeacherUserId ? Number(reqForm.preferredTeacherUserId) : null,
      }),
    });
    await loadTimetableMeta();
    onToast('Weekly subject period quota saved.');
  };

  const handleDeleteReq = async (id: number) => {
    await erpFetch(`/api/erp/admin/timetable/requirements/${id}`, { method: 'DELETE' });
    await loadTimetableMeta();
  };

  const toggleTeacherAvailability = async (dayOfWeek: number, periodNo: number, currentlyAvailable: boolean) => {
    if (!availTeacherId) return;
    await erpFetch('/api/erp/admin/teacher-availability', {
      method: 'PUT',
      body: JSON.stringify({
        teacherUserId: availTeacherId,
        dayOfWeek,
        periodNo,
        isAvailable: !currentlyAvailable,
      }),
    });
    await loadTimetableMeta();
  };

  const handleAutoGenerate = async (publishImmediately: boolean) => {
    setGenerating(true);
    try {
      const report = await erpFetch<{
        placedPeriods: number;
        requestedPeriods: number;
        warnings: string[];
        conflicts: { type: string; detail: string }[];
      }>('/api/erp/admin/timetable/generate', {
        method: 'POST',
        body: JSON.stringify({
          classIds: selectedClassId ? [selectedClassId] : [],
          publishImmediately,
        }),
      });
      setGenReport({
        placedPeriods: report.placedPeriods,
        requestedPeriods: report.requestedPeriods,
        warnings: report.warnings || [],
      });
      await loadClassTimetable(selectedClassId);
      onToast(
        `Automatic generator placed ${report.placedPeriods}/${report.requestedPeriods} periods${publishImmediately ? ' & published' : ''}.`
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleManualSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/timetable', {
      method: 'PUT',
      body: JSON.stringify({
        classId: selectedClassId,
        dayOfWeek: Number(slotForm.dayOfWeek),
        periodNo: Number(slotForm.periodNo),
        subjectId: Number(slotForm.subjectId),
        teacherUserId: slotForm.teacherUserId ? Number(slotForm.teacherUserId) : null,
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        room: slotForm.room,
      }),
    });
    await loadClassTimetable(selectedClassId);
    onToast('Timetable slot updated.');
  };

  const handlePublishClass = async () => {
    if (!selectedClassId) return;
    await erpFetch('/api/erp/admin/timetable/publish', {
      method: 'POST',
      body: JSON.stringify({ classId: selectedClassId }),
    });
    onToast('Class timetable published to students & parents.');
  };

  const classRequirements = requirements.filter((r) => !selectedClassId || r.class_id === selectedClassId);

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#14332B] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#B8862D]" />
            Automatic Timetable Generator &amp; Conflict Validator
          </h2>
          <p className="text-xs text-[#4A5A54] mt-1">
            Generates clash-free class schedules respecting teacher assignments, availability grid, daily spread, and break timings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
            className="px-3 py-2 text-xs border border-[#D7D1C5] rounded-md bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.section}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={generating || !selectedClassId}
            onClick={() => handleAutoGenerate(false)}
            className="px-4 py-2 bg-[#1D5C48] hover:bg-[#14332B] text-white text-xs font-semibold rounded-md whitespace-nowrap"
          >
            {generating ? 'Generating...' : 'Auto-Generate Draft'}
          </button>
          <button
            type="button"
            disabled={generating || !selectedClassId}
            onClick={() => handleAutoGenerate(true)}
            className="px-4 py-2 bg-[#B8862D] hover:bg-[#9E7022] text-white text-xs font-semibold rounded-md whitespace-nowrap"
          >
            Auto-Generate &amp; Publish
          </button>
          <button
            type="button"
            onClick={handlePublishClass}
            className="px-4 py-2 bg-[#14332B] text-white text-xs font-semibold rounded-md whitespace-nowrap"
          >
            Publish Current Grid
          </button>
        </div>
      </div>

      {genReport && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 text-xs text-emerald-950 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            Placed {genReport.placedPeriods} out of {genReport.requestedPeriods} requested weekly periods.
          </div>
          {genReport.warnings.map((w, idx) => (
            <div key={idx} className="text-amber-900">• {w}</div>
          ))}
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 text-xs text-red-900 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-700" />
            {conflicts.length} Schedule Conflict(s) Detected
          </div>
          {conflicts.map((c, idx) => (
            <div key={idx}>• {c.detail}</div>
          ))}
        </div>
      )}

      {/* Visual Timetable Preview */}
      <TimetableGrid entries={entries} mode="student" />

      {/* Bell Timings + Weekly Subject Requirements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveSettings} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
          <h3 className="font-serif text-base font-semibold text-[#14332B] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1D5C48]" />
            School Bell &amp; Break Timings
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="block">
              <span className="text-[#4A5A54]">Periods / Day</span>
              <input
                type="number"
                min={4}
                max={10}
                value={settingsForm.periodsPerDay}
                onChange={(e) => setSettingsForm({ ...settingsForm, periodsPerDay: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Working Days</span>
              <select
                value={settingsForm.workingDays}
                onChange={(e) => setSettingsForm({ ...settingsForm, workingDays: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              >
                <option value={5}>Mon–Fri (5)</option>
                <option value={6}>Mon–Sat (6)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Start Time</span>
              <input
                type="time"
                value={settingsForm.schoolStartTime}
                onChange={(e) => setSettingsForm({ ...settingsForm, schoolStartTime: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Period (min)</span>
              <input
                type="number"
                min={25}
                max={90}
                value={settingsForm.periodDurationMin}
                onChange={(e) => setSettingsForm({ ...settingsForm, periodDurationMin: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="block">
              <span className="text-[#4A5A54]">Break After Period</span>
              <input
                type="number"
                min={1}
                max={8}
                value={settingsForm.breakAfterPeriod}
                onChange={(e) => setSettingsForm({ ...settingsForm, breakAfterPeriod: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Break Name</span>
              <input
                type="text"
                value={settingsForm.breakLabel}
                onChange={(e) => setSettingsForm({ ...settingsForm, breakLabel: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Duration (min)</span>
              <input
                type="number"
                min={10}
                max={60}
                value={settingsForm.breakDurationMin}
                onChange={(e) => setSettingsForm({ ...settingsForm, breakDurationMin: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#4A5A54]">
            {periodSchedule.slice(0, 6).map((p, idx) => (
              <span key={idx} className="px-2 py-0.5 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                {p.isBreak ? p.breakLabel : `P${p.periodNo}`}: {p.startTime}–{p.endTime}
              </span>
            ))}
          </div>
          <button type="submit" className="px-4 py-2 bg-[#14332B] text-white text-xs font-semibold rounded-md">
            Save Timing Configuration
          </button>
        </form>

        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Subject Weekly Period Quotas</h3>
          <form onSubmit={handleSaveReq} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <select
              value={reqForm.classId}
              onChange={(e) => setReqForm({ ...reqForm, classId: Number(e.target.value) })}
              className="sm:col-span-3 px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.section}
                </option>
              ))}
            </select>
            <select
              value={reqForm.subjectId}
              onChange={(e) => setReqForm({ ...reqForm, subjectId: Number(e.target.value) })}
              className="sm:col-span-3 px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={reqForm.preferredTeacherUserId}
              onChange={(e) => setReqForm({ ...reqForm, preferredTeacherUserId: e.target.value })}
              className="sm:col-span-3 px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            >
              <option value="">Auto Teacher</option>
              {teachers.map((t) => (
                <option key={t.userId} value={t.userId}>
                  {t.fullName}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={12}
              value={reqForm.periodsPerWeek}
              onChange={(e) => setReqForm({ ...reqForm, periodsPerWeek: Number(e.target.value) })}
              className="sm:col-span-1 px-2 py-2 border border-[#D7D1C5] rounded-md text-center"
            />
            <button type="submit" className="sm:col-span-2 px-3 py-2 bg-[#14332B] text-white font-semibold rounded-md">
              Set
            </button>
          </form>

          <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
            {classRequirements.length === 0 ? (
              <p className="text-[#4A5A54]">No explicit weekly quotas configured yet (generator falls back to teacher assignments).</p>
            ) : (
              classRequirements.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-3 py-2 bg-[#F7F5F0] rounded border border-[#E4DFD4]">
                  <div>
                    <span className="font-semibold text-[#14332B]">{r.subjectName}</span> · {r.periods_per_week} periods/wk
                    <span className="text-[#4A5A54]"> ({r.teacherName || 'Assigned Faculty'})</span>
                  </div>
                  <button type="button" onClick={() => handleDeleteReq(r.id)} className="text-red-700 hover:text-red-900">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Teacher Availability Matrix + Manual Override */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-semibold text-[#14332B]">Teacher Availability Matrix</h3>
            <select
              value={availTeacherId}
              onChange={(e) => setAvailTeacherId(Number(e.target.value))}
              className="px-3 py-1.5 text-xs border border-[#D7D1C5] rounded-md"
            >
              {teachers.map((t) => (
                <option key={t.userId} value={t.userId}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          {availTeacherId ? (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-[11px] border-collapse">
                <thead>
                  <tr className="bg-[#F7F5F0] border-b border-[#E4DFD4]">
                    <th className="py-2 px-2 text-left">Period</th>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].slice(0, settingsForm.workingDays).map((d) => (
                      <th key={d} className="py-2 px-2">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {Array.from({ length: settingsForm.periodsPerDay }, (_, i) => i + 1).map((pNo) => (
                    <tr key={pNo}>
                      <td className="py-1.5 px-2 text-left font-mono font-semibold">P{pNo}</td>
                      {Array.from({ length: settingsForm.workingDays }, (_, j) => j + 1).map((dow) => {
                        const row = availability.find(
                          (a) => a.teacherUserId === availTeacherId && a.dayOfWeek === dow && a.periodNo === pNo
                        );
                        const avail = row ? row.isAvailable === 1 : true;
                        return (
                          <td key={dow} className="py-1 px-1">
                            <button
                              type="button"
                              onClick={() => toggleTeacherAvailability(dow, pNo, avail)}
                              className={`w-full py-1 rounded text-[10px] font-semibold ${
                                avail ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {avail ? 'Free' : 'Busy'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[#4A5A54]">Create or seed teachers to configure period availability.</p>
          )}
        </div>

        <form onSubmit={handleManualSlot} className="lg:col-span-5 bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Manual Slot Override</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="text-[#4A5A54]">Day</span>
              <select
                value={slotForm.dayOfWeek}
                onChange={(e) => setSlotForm({ ...slotForm, dayOfWeek: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              >
                <option value={1}>Monday</option>
                <option value={2}>Tuesday</option>
                <option value={3}>Wednesday</option>
                <option value={4}>Thursday</option>
                <option value={5}>Friday</option>
                <option value={6}>Saturday</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Period No.</span>
              <input
                type="number"
                min={1}
                max={10}
                value={slotForm.periodNo}
                onChange={(e) => setSlotForm({ ...slotForm, periodNo: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="text-[#4A5A54]">Subject</span>
              <select
                value={slotForm.subjectId}
                onChange={(e) => setSlotForm({ ...slotForm, subjectId: Number(e.target.value) })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[#4A5A54]">Teacher</span>
              <select
                value={slotForm.teacherUserId}
                onChange={(e) => setSlotForm({ ...slotForm, teacherUserId: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded-md"
              >
                <option value="">Unassigned</option>
                {teachers.map((t) => (
                  <option key={t.userId} value={t.userId}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <input
              type="text"
              value={slotForm.startTime}
              onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
              placeholder="08:00"
              className="px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            />
            <input
              type="text"
              value={slotForm.endTime}
              onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
              placeholder="08:40"
              className="px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            />
            <input
              type="text"
              value={slotForm.room}
              onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
              placeholder="Room 101"
              className="px-2.5 py-2 border border-[#D7D1C5] rounded-md"
            />
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md">
            Save Timetable Slot
          </button>
        </form>
      </div>
    </div>
  );
}
