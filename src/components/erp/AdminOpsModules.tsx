import React, { useCallback, useEffect, useState } from 'react';
import { BookMarked, Bus, CreditCard, FileSpreadsheet, Globe, Shield, Trash2 } from 'lucide-react';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { StatusBadge } from './SharedWidgets';

interface StudentOption {
  userId: number;
  fullName: string;
  admissionNo: string;
  className: string;
  section: string;
}

export function AdminAdmissionsCareersPanel({ onToast }: { onToast: (msg: string) => void }) {
  const { erpFetch } = useErpAuth();
  const [admissions, setAdmissions] = useState<
    { id: number; reference_id: string; parent_name: string; student_name: string; applying_class: string; phone: string; email: string; status: string; office_notes: string; created_at: string }[]
  >([]);
  const [jobs, setJobs] = useState<
    { id: number; reference_id: string; opening_title: string; applicant_name: string; phone: string; email: string; qualification: string; experience_years: string; status: string; created_at: string }[]
  >([]);

  const load = useCallback(async () => {
    const [a, j] = await Promise.all([
      erpFetch<{ applications: typeof admissions }>('/api/erp/admin/admissions'),
      erpFetch<{ applications: typeof jobs }>('/api/erp/admin/careers-applications'),
    ]);
    setAdmissions(a.applications || []);
    setJobs(j.applications || []);
  }, [erpFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAdmission = async (id: number, status: string, officeNotes: string) => {
    await erpFetch(`/api/erp/admin/admissions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, officeNotes }),
    });
    await load();
    onToast('Admission application updated.');
  };

  const updateJob = async (id: number, status: string) => {
    await erpFetch(`/api/erp/admin/careers-applications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
    onToast('Career application status updated.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-[#14332B]">Admission Enquiries ({admissions.length})</h2>
        {admissions.length === 0 ? (
          <p className="text-sm text-[#4A5A54]">No admission enquiries recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {admissions.map((app) => (
              <div key={app.id} className="p-4 bg-[#F7F5F0] border border-[#E4DFD4] rounded-md text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#14332B]">{app.reference_id}</span>
                    <span className="ml-2 font-semibold text-[#14221E]">{app.student_name}</span> ({app.applying_class})
                  </div>
                  <StatusBadge status={app.status} />
                </div>
                <div className="text-[#4A5A54]">
                  Parent: {app.parent_name} · {app.phone} {app.email ? `· ${app.email}` : ''}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(['pending', 'contacted', 'interaction_scheduled', 'admitted', 'archived'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateAdmission(app.id, st, app.office_notes || `Updated to ${st}`)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                        app.status === st ? 'bg-[#14332B] text-white border-[#14332B]' : 'bg-white border-[#D7D1C5]'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-[#14332B]">Faculty &amp; Staff Applications ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-[#4A5A54]">No career applications received yet.</p>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div key={job.id} className="p-4 bg-[#F7F5F0] border border-[#E4DFD4] rounded-md text-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#14332B]">
                    {job.applicant_name} · {job.opening_title}
                  </div>
                  <div className="text-[#4A5A54]">
                    {job.qualification} ({job.experience_years || 'Exp not stated'}) · {job.phone} · {job.email}
                  </div>
                </div>
                <select
                  value={job.status}
                  onChange={(e) => updateJob(job.id, e.target.value)}
                  className="px-2.5 py-1.5 border border-[#D7D1C5] rounded bg-white text-xs"
                >
                  <option value="received">Received</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="interview_scheduled">Interview Scheduled</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminTransportLibraryPanel({
  students,
  onToast,
}: {
  students: StudentOption[];
  onToast: (msg: string) => void;
}) {
  const { erpFetch } = useErpAuth();
  const [routes, setRoutes] = useState<
    { id: number; route_code: string; route_name: string; vehicle_no: string; driver_name: string; driver_phone: string; departure_time: string; stops_summary: string; monthly_fee: number }[]
  >([]);
  const [assignments, setAssignments] = useState<
    { id: number; studentName: string; admissionNo: string; className: string; section: string; routeCode: string; routeName: string; pickup_stop: string }[]
  >([]);
  const [books, setBooks] = useState<
    { id: number; isbn: string; title: string; author: string; category: string; shelf_code: string; total_copies: number; available_copies: number }[]
  >([]);
  const [issues, setIssues] = useState<
    { id: number; bookTitle: string; borrowerName: string; borrowerRole: string; issued_on: string; due_date: string; status: string }[]
  >([]);

  const [routeForm, setRouteForm] = useState({
    routeCode: '',
    routeName: '',
    vehicleNo: '',
    driverName: '',
    driverPhone: '',
    attendantName: '',
    stopsSummary: '',
    departureTime: '07:15',
    monthlyFee: 1800,
  });
  const [assignForm, setAssignForm] = useState({ studentUserId: '', routeId: '', pickupStop: '' });
  const [bookForm, setBookForm] = useState({ isbn: '', title: '', author: '', category: 'Science', shelfCode: 'S-01', totalCopies: 3 });
  const [issueForm, setIssueForm] = useState({ bookId: '', borrowerUserId: '', dueDate: '' });

  const load = useCallback(async () => {
    const [t, l] = await Promise.all([
      erpFetch<{ routes: typeof routes; assignments: typeof assignments }>('/api/erp/admin/transport'),
      erpFetch<{ books: typeof books; issues: typeof issues }>('/api/erp/admin/library'),
    ]);
    setRoutes(t.routes || []);
    setAssignments(t.assignments || []);
    setBooks(l.books || []);
    setIssues(l.issues || []);
  }, [erpFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const addRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/transport/routes', { method: 'POST', body: JSON.stringify(routeForm) });
    setRouteForm({ routeCode: '', routeName: '', vehicleNo: '', driverName: '', driverPhone: '', attendantName: '', stopsSummary: '', departureTime: '07:15', monthlyFee: 1800 });
    await load();
    onToast('Transport route added.');
  };

  const assignTransport = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/transport/assign', { method: 'POST', body: JSON.stringify(assignForm) });
    setAssignForm({ studentUserId: '', routeId: '', pickupStop: '' });
    await load();
    onToast('Student assigned to bus route.');
  };

  const addBook = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/library/books', { method: 'POST', body: JSON.stringify(bookForm) });
    setBookForm({ isbn: '', title: '', author: '', category: 'Science', shelfCode: 'S-01', totalCopies: 3 });
    await load();
    onToast('Library book added.');
  };

  const issueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/library/issue', { method: 'POST', body: JSON.stringify(issueForm) });
    setIssueForm({ bookId: '', borrowerUserId: '', dueDate: '' });
    await load();
    onToast('Book issued.');
  };

  const returnBook = async (id: number) => {
    await erpFetch(`/api/erp/admin/library/issues/${id}/return`, { method: 'PATCH' });
    await load();
    onToast('Book marked returned.');
  };

  return (
    <div className="space-y-8">
      {/* Transport Section */}
      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-5">
        <h2 className="font-serif text-lg font-semibold text-[#14332B] flex items-center gap-2">
          <Bus className="w-5 h-5 text-[#1D5C48]" />
          School Transport Routes &amp; Student Passes
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={addRoute} className="space-y-2.5 text-xs bg-[#F7F5F0] p-4 rounded-md border border-[#E4DFD4]">
            <div className="font-semibold text-[#14332B]">Add Bus Route</div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Code (e.g. RT-02)" value={routeForm.routeCode} onChange={(e) => setRouteForm({ ...routeForm, routeCode: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input required placeholder="Route Name" value={routeForm.routeName} onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input required placeholder="Vehicle No." value={routeForm.vehicleNo} onChange={(e) => setRouteForm({ ...routeForm, vehicleNo: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input required placeholder="Driver Name" value={routeForm.driverName} onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input placeholder="Driver Phone" value={routeForm.driverPhone} onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input placeholder="Departure (07:15)" value={routeForm.departureTime} onChange={(e) => setRouteForm({ ...routeForm, departureTime: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
            </div>
            <input required placeholder="Stops summary" value={routeForm.stopsSummary} onChange={(e) => setRouteForm({ ...routeForm, stopsSummary: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
            <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Create Route</button>
          </form>

          <form onSubmit={assignTransport} className="space-y-2.5 text-xs bg-[#F7F5F0] p-4 rounded-md border border-[#E4DFD4]">
            <div className="font-semibold text-[#14332B]">Assign Student to Route</div>
            <select required value={assignForm.studentUserId} onChange={(e) => setAssignForm({ ...assignForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded">
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>
              ))}
            </select>
            <select required value={assignForm.routeId} onChange={(e) => setAssignForm({ ...assignForm, routeId: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded">
              <option value="">Select Route</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>{r.route_code} — {r.route_name}</option>
              ))}
            </select>
            <input required placeholder="Pickup Stop Name" value={assignForm.pickupStop} onChange={(e) => setAssignForm({ ...assignForm, pickupStop: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
            <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Assign Student Pass</button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {routes.map((r) => (
            <div key={r.id} className="p-3.5 border border-[#E4DFD4] rounded-md flex justify-between gap-2">
              <div>
                <div className="font-semibold text-[#14332B]">{r.route_code} · {r.route_name}</div>
                <div className="text-[#4A5A54]">Vehicle: {r.vehicle_no} · Departs {r.departure_time} · Driver: {r.driver_name}</div>
                <div className="text-[#4A5A54] mt-1">Stops: {r.stops_summary}</div>
              </div>
              <button type="button" onClick={async () => { await erpFetch(`/api/erp/admin/transport/routes/${r.id}`, { method: 'DELETE' }); await load(); }} className="text-red-700 h-fit">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {assignments.length > 0 && (
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#14332B]">Active Student Bus Passes ({assignments.length})</div>
            {assignments.map((a) => (
              <div key={a.id} className="px-3 py-2 bg-[#F7F5F0] rounded flex justify-between">
                <span>{a.studentName} ({a.className} {a.section})</span>
                <span className="font-mono">{a.routeCode} · {a.pickup_stop}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Library Section */}
      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-5">
        <h2 className="font-serif text-lg font-semibold text-[#14332B] flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-[#B8862D]" />
          Central Library Catalog &amp; Book Circulation
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={addBook} className="space-y-2.5 text-xs bg-[#F7F5F0] p-4 rounded-md border border-[#E4DFD4]">
            <div className="font-semibold text-[#14332B]">Add Book to Catalog</div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="ISBN" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input required placeholder="Book Title" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input required placeholder="Author" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input placeholder="Category" value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input placeholder="Shelf" value={bookForm.shelfCode} onChange={(e) => setBookForm({ ...bookForm, shelfCode: e.target.value })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
              <input type="number" min={1} placeholder="Copies" value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })} className="px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
            </div>
            <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">Add Book</button>
          </form>

          <form onSubmit={issueBook} className="space-y-2.5 text-xs bg-[#F7F5F0] p-4 rounded-md border border-[#E4DFD4]">
            <div className="font-semibold text-[#14332B]">Issue Book to Student</div>
            <select required value={issueForm.bookId} onChange={(e) => setIssueForm({ ...issueForm, bookId: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded">
              <option value="">Select Book</option>
              {books.filter((b) => b.available_copies > 0).map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.available_copies} avail)</option>
              ))}
            </select>
            <select required value={issueForm.borrowerUserId} onChange={(e) => setIssueForm({ ...issueForm, borrowerUserId: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded">
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>
              ))}
            </select>
            <input required type="date" value={issueForm.dueDate} onChange={(e) => setIssueForm({ ...issueForm, dueDate: e.target.value })} className="w-full px-2.5 py-2 bg-white border border-[#D7D1C5] rounded" />
            <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Issue Book</button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <h3 className="font-semibold text-[#14332B] mb-2">Library Catalog ({books.length})</h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {books.map((b) => (
                <div key={b.id} className="p-2.5 bg-[#F7F5F0] rounded flex justify-between">
                  <div>
                    <div className="font-semibold text-[#14332B]">{b.title}</div>
                    <div className="text-[#4A5A54]">{b.author} · Shelf {b.shelf_code}</div>
                  </div>
                  <span className="font-mono">{b.available_copies}/{b.total_copies}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-[#14332B] mb-2">Issued Books ({issues.length})</h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {issues.map((iss) => (
                <div key={iss.id} className="p-2.5 bg-[#F7F5F0] rounded flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#14332B]">{iss.bookTitle}</div>
                    <div className="text-[#4A5A54]">{iss.borrowerName} · Due {iss.due_date}</div>
                  </div>
                  {iss.status === 'issued' ? (
                    <button type="button" onClick={() => returnBook(iss.id)} className="px-2.5 py-1 bg-[#14332B] text-white rounded text-[11px]">
                      Return
                    </button>
                  ) : (
                    <StatusBadge status={iss.status} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminFeesAndReportsPanel({
  students,
  onToast,
}: {
  students: StudentOption[];
  onToast: (msg: string) => void;
}) {
  const { catalog, erpFetch } = useErpAuth();
  const classes = catalog?.classes || [];

  const [structures, setStructures] = useState<{ id: number; className: string; section: string; tuition_annual: number; activity_fee: number; exam_fee: number; admission_fee: number }[]>([]);
  const [accounts, setAccounts] = useState<{ id: number; studentUserId: number; studentName: string; admissionNo: string; className: string; section: string; annualFeeAmount: number; paidAmount: number; dueDate: string }[]>([]);
  const [reports, setReports] = useState<{
    classAttendance: { className: string; totalMarked: number; presentCount: number }[];
    examAverages: { examName: string; entriesCount: number; avgPercentage: number | null }[];
    feeReport: { className: string; accountsCount: number; billed: number; collected: number }[];
  } | null>(null);

  const [structForm, setStructForm] = useState({ classId: classes[0]?.id || 0, tuitionAnnual: 36000, activityFee: 4500, examFee: 2000, admissionFee: 5000, notes: '' });
  const [accForm, setAccForm] = useState({ studentUserId: '', annualFeeAmount: 42500, dueDate: '2026-12-31', notes: '' });
  const [payForm, setPayForm] = useState({ studentUserId: '', amountPaid: 15000, paymentMode: 'Online / UPI', receiptNo: '' });

  const load = useCallback(async () => {
    const [f, r] = await Promise.all([
      erpFetch<{ structures: typeof structures; accounts: typeof accounts }>('/api/erp/admin/fee-structures'),
      erpFetch<NonNullable<typeof reports>>('/api/erp/admin/reports/summary'),
    ]);
    setStructures(f.structures || []);
    setAccounts(f.accounts || []);
    setReports(r);
  }, [erpFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/fee-structures', { method: 'POST', body: JSON.stringify(structForm) });
    await load();
    onToast('Class fee structure saved.');
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await erpFetch('/api/erp/admin/fee-accounts', { method: 'POST', body: JSON.stringify(accForm) });
    await load();
    onToast('Student fee ledger configured.');
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await erpFetch<{ receiptNo: string }>('/api/erp/admin/fee-payments', { method: 'POST', body: JSON.stringify(payForm) });
    await load();
    onToast(`Fee receipt ${res.receiptNo} recorded.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={saveStructure} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-semibold text-[#14332B] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#1D5C48]" />
            Class Fee Structure
          </h3>
          <select value={structForm.classId} onChange={(e) => setStructForm({ ...structForm, classId: Number(e.target.value) })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label>Annual Tuition<input type="number" value={structForm.tuitionAnnual} onChange={(e) => setStructForm({ ...structForm, tuitionAnnual: Number(e.target.value) })} className="mt-1 w-full px-2 py-1.5 border border-[#D7D1C5] rounded" /></label>
            <label>Activity Fee<input type="number" value={structForm.activityFee} onChange={(e) => setStructForm({ ...structForm, activityFee: Number(e.target.value) })} className="mt-1 w-full px-2 py-1.5 border border-[#D7D1C5] rounded" /></label>
            <label>Exam Fee<input type="number" value={structForm.examFee} onChange={(e) => setStructForm({ ...structForm, examFee: Number(e.target.value) })} className="mt-1 w-full px-2 py-1.5 border border-[#D7D1C5] rounded" /></label>
            <label>Admission Fee<input type="number" value={structForm.admissionFee} onChange={(e) => setStructForm({ ...structForm, admissionFee: Number(e.target.value) })} className="mt-1 w-full px-2 py-1.5 border border-[#D7D1C5] rounded" /></label>
          </div>
          <button type="submit" className="w-full py-2 bg-[#14332B] text-white font-semibold rounded">Save Class Structure</button>
        </form>

        <form onSubmit={saveAccount} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Assign Student Fee Account</h3>
          <select required value={accForm.studentUserId} onChange={(e) => setAccForm({ ...accForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
            <option value="">Select Student</option>
            {students.map((s) => <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>)}
          </select>
          <input required type="number" placeholder="Annual Total (₹)" value={accForm.annualFeeAmount} onChange={(e) => setAccForm({ ...accForm, annualFeeAmount: Number(e.target.value) })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
          <input required type="date" value={accForm.dueDate} onChange={(e) => setAccForm({ ...accForm, dueDate: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
          <button type="submit" className="w-full py-2 bg-[#1D5C48] text-white font-semibold rounded">Save Student Ledger</button>
        </form>

        <form onSubmit={recordPayment} className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Record Fee Receipt</h3>
          <select required value={payForm.studentUserId} onChange={(e) => setPayForm({ ...payForm, studentUserId: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded">
            <option value="">Select Student</option>
            {students.map((s) => <option key={s.userId} value={s.userId}>{s.fullName} ({s.admissionNo})</option>)}
          </select>
          <input required type="number" placeholder="Amount Paid (₹)" value={payForm.amountPaid} onChange={(e) => setPayForm({ ...payForm, amountPaid: Number(e.target.value) })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
          <input placeholder="Mode (UPI / Bank / Cash)" value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" />
          <button type="submit" className="w-full py-2 bg-[#B8862D] text-white font-semibold rounded">Record Receipt</button>
        </form>
      </div>

      <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
        <h3 className="font-serif text-base font-semibold text-[#14332B]">Student Fee Ledgers ({accounts.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                <th className="py-2 px-3">Student</th>
                <th className="py-2 px-3">Class</th>
                <th className="py-2 px-3">Annual Fee</th>
                <th className="py-2 px-3">Paid</th>
                <th className="py-2 px-3">Balance</th>
                <th className="py-2 px-3">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DFD4]">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-3 font-semibold text-[#14332B]">{a.studentName} ({a.admissionNo})</td>
                  <td className="py-2 px-3">{a.className} {a.section}</td>
                  <td className="py-2 px-3 font-mono tabular-nums">₹{a.annualFeeAmount.toLocaleString('en-IN')}</td>
                  <td className="py-2 px-3 font-mono text-emerald-800 tabular-nums">₹{a.paidAmount.toLocaleString('en-IN')}</td>
                  <td className="py-2 px-3 font-mono text-amber-900 tabular-nums">₹{Math.max(0, a.annualFeeAmount - a.paidAmount).toLocaleString('en-IN')}</td>
                  <td className="py-2 px-3 font-mono">{a.dueDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {reports && (
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#14332B] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#1D5C48]" />
              Class-Wise Consolidated Analytics Report
            </h3>
            <button type="button" onClick={() => window.print()} className="px-3 py-1.5 text-xs bg-[#14332B] text-white rounded">
              Print Report
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-[#14332B] mb-2">Attendance Summary by Class</div>
              <div className="space-y-1">
                {reports.classAttendance.map((c) => (
                  <div key={c.className} className="flex justify-between p-2 bg-[#F7F5F0] rounded">
                    <span>{c.className}</span>
                    <span className="font-mono tabular-nums">{c.presentCount}/{c.totalMarked} present entries</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="font-semibold text-[#14332B] mb-2">Fee Collection by Class</div>
              <div className="space-y-1">
                {reports.feeReport.map((f) => (
                  <div key={f.className} className="flex justify-between p-2 bg-[#F7F5F0] rounded">
                    <span>{f.className}</span>
                    <span className="font-mono tabular-nums">₹{f.collected.toLocaleString('en-IN')} / ₹{f.billed.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPublicCmsAndGovernancePanel({ onToast }: { onToast: (msg: string) => void }) {
  const { token, erpFetch } = useErpAuth();
  const { schoolProfile, homepage, events, careers, refresh } = useSiteData();

  const [profileForm, setProfileForm] = useState(schoolProfile);
  const [homeForm, setHomeForm] = useState({
    heroTitle: homepage.heroTitle,
    heroSubtitle: homepage.heroSubtitle,
    vision: homepage.vision,
    mission: homepage.mission,
  });
  const [eventForm, setEventForm] = useState({ title: '', date: '', time: '09:30 AM', venue: 'Main Auditorium', category: 'Academic', description: '' });
  const [careerForm, setCareerForm] = useState({ title: '', department: '', type: 'Full-Time', qualification: '', summary: '' });

  const [permissions, setPermissions] = useState<{ role: string; permissionKey: string; isAllowed: number }[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<{ id: number; actor_name: string; actor_role: string; action: string; entity_type: string; details: string; created_at: string }[]>([]);

  useEffect(() => {
    setProfileForm(schoolProfile);
    setHomeForm({ heroTitle: homepage.heroTitle, heroSubtitle: homepage.heroSubtitle, vision: homepage.vision, mission: homepage.mission });
  }, [schoolProfile, homepage]);

  const loadGovernance = useCallback(async () => {
    const [p, s, l] = await Promise.all([
      erpFetch<{ permissions: typeof permissions }>('/api/erp/admin/permissions'),
      erpFetch<{ settings: Record<string, string> }>('/api/erp/admin/settings'),
      erpFetch<{ logs: typeof auditLogs }>('/api/erp/admin/audit-logs'),
    ]);
    setPermissions(p.permissions || []);
    setSettings(s.settings || {});
    setAuditLogs(l.logs || []);
  }, [erpFetch]);

  useEffect(() => {
    void loadGovernance();
  }, [loadGovernance]);

  const cmsFetch = async (url: string, method: string, body?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error('CMS update failed');
    await refresh();
  };

  return (
    <div className="space-y-8">
      {/* Public School Profile & Placeholders CMS */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await cmsFetch('/api/admin/cms/profile', 'PUT', profileForm);
          onToast('Public School Profile & Statutory Placeholders updated.');
        }}
        className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-4"
      >
        <h2 className="font-serif text-xl font-semibold text-[#14332B] flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#1D5C48]" />
          Public Website CMS · School Identity &amp; Official Placeholders
        </h2>
        <p className="text-xs text-[#4A5A54]">
          Replace placeholder fields below with verified official records whenever confirmed by the Trust/Principal. Changes apply live across Homepage, About, Admissions, Disclosure, and Footer.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { key: 'name' as const, label: 'School Name' },
            { key: 'motto' as const, label: 'Motto' },
            { key: 'affiliationBoard' as const, label: 'Board Affiliation' },
            { key: 'affiliationNumber' as const, label: 'Affiliation Number' },
            { key: 'schoolCode' as const, label: 'School Code' },
            { key: 'managingTrust' as const, label: 'Managing Trust / Society' },
            { key: 'principalName' as const, label: 'Principal Name' },
            { key: 'principalQualification' as const, label: 'Principal Qualification' },
            { key: 'foundedLabel' as const, label: 'Establishment Year' },
            { key: 'campusAddress' as const, label: 'Campus Address' },
            { key: 'primaryPhone' as const, label: 'Reception Phone' },
            { key: 'admissionsPhone' as const, label: 'Admissions Phone' },
            { key: 'primaryEmail' as const, label: 'Primary Email' },
            { key: 'admissionsEmail' as const, label: 'Admissions Email' },
            { key: 'officeHours' as const, label: 'Office Hours' },
          ].map((f) => (
            <label key={f.key} className="block">
              <span className="text-[#4A5A54] font-medium">{f.label}</span>
              <input
                type="text"
                value={String(profileForm[f.key] || '')}
                onChange={(e) => setProfileForm({ ...profileForm, [f.key]: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="block">
            <span className="text-[#4A5A54] font-medium">Principal&apos;s Message</span>
            <textarea
              rows={3}
              value={profileForm.principalMessage}
              onChange={(e) => setProfileForm({ ...profileForm, principalMessage: e.target.value })}
              className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded"
            />
          </label>
          <label className="block">
            <span className="text-[#4A5A54] font-medium">Management Message</span>
            <textarea
              rows={3}
              value={profileForm.managementMessage}
              onChange={(e) => setProfileForm({ ...profileForm, managementMessage: e.target.value })}
              className="mt-1 w-full px-2.5 py-2 border border-[#D7D1C5] rounded"
            />
          </label>
        </div>

        <button type="submit" className="px-5 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded">
          Save School Profile to Live Site
        </button>
      </form>

      {/* Homepage & Vision CMS + Public Events & Careers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await cmsFetch('/api/admin/cms/homepage', 'PUT', homeForm);
            onToast('Homepage hero & vision updated.');
          }}
          className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
        >
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Homepage Headline, Vision &amp; Mission</h3>
          <input value={homeForm.heroTitle} onChange={(e) => setHomeForm({ ...homeForm, heroTitle: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" placeholder="Hero Title" />
          <textarea rows={2} value={homeForm.heroSubtitle} onChange={(e) => setHomeForm({ ...homeForm, heroSubtitle: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" placeholder="Hero Subtitle" />
          <textarea rows={2} value={homeForm.vision} onChange={(e) => setHomeForm({ ...homeForm, vision: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" placeholder="Vision" />
          <textarea rows={2} value={homeForm.mission} onChange={(e) => setHomeForm({ ...homeForm, mission: e.target.value })} className="w-full px-2.5 py-2 border border-[#D7D1C5] rounded" placeholder="Mission" />
          <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white font-semibold rounded">Update Homepage Copy</button>
        </form>

        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-semibold text-[#14332B]">Public Events ({events.length}) &amp; Careers ({careers.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await cmsFetch('/api/admin/cms/events', 'POST', eventForm);
              setEventForm({ title: '', date: '', time: '09:30 AM', venue: 'Main Auditorium', category: 'Academic', description: '' });
              onToast('Public event added.');
            }}
            className="grid grid-cols-2 gap-2 pb-3 border-b border-[#E4DFD4]"
          >
            <input required placeholder="New Event Title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <input required placeholder="Date (e.g. 15 Mar 2027)" value={eventForm.date} onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })} className="px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <input placeholder="Description" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className="col-span-2 px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <button type="submit" className="col-span-2 py-1.5 bg-[#14332B] text-white font-semibold rounded">Add Public Event</button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await cmsFetch('/api/admin/cms/careers', 'POST', careerForm);
              setCareerForm({ title: '', department: '', type: 'Full-Time', qualification: '', summary: '' });
              onToast('Career opening posted.');
            }}
            className="grid grid-cols-2 gap-2"
          >
            <input required placeholder="Job Role Title" value={careerForm.title} onChange={(e) => setCareerForm({ ...careerForm, title: e.target.value })} className="px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <input required placeholder="Department" value={careerForm.department} onChange={(e) => setCareerForm({ ...careerForm, department: e.target.value })} className="px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <input required placeholder="Required Qualification" value={careerForm.qualification} onChange={(e) => setCareerForm({ ...careerForm, qualification: e.target.value })} className="col-span-2 px-2 py-1.5 border border-[#D7D1C5] rounded" />
            <button type="submit" className="col-span-2 py-1.5 bg-[#B8862D] text-white font-semibold rounded">Post Job Opening</button>
          </form>
        </div>
      </div>

      {/* Role Permissions + System Settings + Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#14332B] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1D5C48]" />
            Role Permissions Matrix
          </h3>
          <div className="space-y-1.5 text-xs">
            {permissions.map((p) => (
              <div key={`${p.role}-${p.permissionKey}`} className="flex items-center justify-between p-2 bg-[#F7F5F0] rounded">
                <span>
                  <strong className="uppercase text-[#14332B]">{p.role}</strong> · {p.permissionKey}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await erpFetch('/api/erp/admin/permissions', {
                      method: 'PUT',
                      body: JSON.stringify({ role: p.role, permissionKey: p.permissionKey, isAllowed: !p.isAllowed }),
                    });
                    await loadGovernance();
                  }}
                  className={`px-2.5 py-0.5 rounded font-semibold ${p.isAllowed ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700'}`}
                >
                  {p.isAllowed ? 'Allowed' : 'Restricted'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await erpFetch('/api/erp/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
            onToast('System settings updated.');
          }}
          className="bg-white border border-[#E4DFD4] rounded-md p-5 space-y-3 text-xs"
        >
          <h3 className="font-serif text-base font-semibold text-[#14332B]">ERP System Settings</h3>
          {Object.entries(settings).map(([k, v]) => (
            <label key={k} className="block">
              <span className="font-mono text-[#4A5A54]">{k}</span>
              <input
                value={v}
                onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 border border-[#D7D1C5] rounded"
              />
            </label>
          ))}
          <button type="submit" className="px-4 py-2 bg-[#14332B] text-white font-semibold rounded">
            Save System Settings
          </button>
        </form>
      </div>

      <div className="bg-white border border-[#E4DFD4] rounded-md p-5">
        <h3 className="font-serif text-base font-semibold text-[#14332B] mb-3">Administrative Audit Trail (Latest 100 Actions)</h3>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4DFD4] text-[#4A5A54] uppercase">
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DFD4]">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-3 font-mono text-[#4A5A54] whitespace-nowrap">{l.created_at}</td>
                  <td className="py-2 px-3">{l.actor_name} ({l.actor_role})</td>
                  <td className="py-2 px-3 font-mono font-semibold text-[#14332B]">{l.action}</td>
                  <td className="py-2 px-3 text-[#4A5A54]">{l.details || l.entity_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
