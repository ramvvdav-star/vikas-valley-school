import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Search, Send } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';

interface SubmissionResult {
  type: 'success' | 'error';
  message: string;
  referenceId?: string;
}

const CLASS_OPTIONS = [
  'Nursery',
  'KG',
  'Class I',
  'Class II',
  'Class III',
  'Class IV',
  'Class V',
  'Class VI',
  'Class VII',
  'Class VIII',
  'Class IX',
  'Class X',
  'Class XI',
  'Class XII',
];

export function AdmissionEnquiryForm() {
  const { schoolProfile } = useSiteData();
  const [form, setForm] = useState({
    parentName: '',
    studentName: '',
    applyingClass: '',
    dob: '',
    previousSchool: '',
    phone: '',
    email: '',
    message: '',
    consent: false,
    _gotcha: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);

    const digits = form.phone.replace(/\D/g, '');
    if (form.parentName.trim().length < 2 || form.studentName.trim().length < 2) {
      setResult({ type: 'error', message: 'Please enter both parent and student names.' });
      return;
    }
    if (!form.applyingClass) {
      setResult({ type: 'error', message: 'Please select the class you are applying for.' });
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setResult({ type: 'error', message: 'Please enter a valid 10-digit phone number.' });
      return;
    }
    if (!form.consent) {
      setResult({ type: 'error', message: 'Please confirm consent so our Admissions Desk may contact you.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries/admission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ type: 'error', message: data.error || 'Could not submit enquiry.' });
      } else {
        setResult({ type: 'success', message: data.message, referenceId: data.referenceId });
        setForm({
          parentName: '',
          studentName: '',
          applyingClass: '',
          dob: '',
          previousSchool: '',
          phone: '',
          email: '',
          message: '',
          consent: false,
          _gotcha: '',
        });
      }
    } catch {
      setResult({
        type: 'error',
        message: `Network error submitting enquiry. Contact ${schoolProfile.admissionsEmail}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="hidden" aria-hidden="true">
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form._gotcha}
          onChange={(e) => setForm({ ...form, _gotcha: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="admParent" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Parent / Guardian Name <span className="text-red-700">*</span>
          </label>
          <input
            id="admParent"
            type="text"
            required
            value={form.parentName}
            onChange={(e) => setForm({ ...form, parentName: e.target.value })}
            placeholder="Full name"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          />
        </div>
        <div>
          <label htmlFor="admStudent" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Student Name <span className="text-red-700">*</span>
          </label>
          <input
            id="admStudent"
            type="text"
            required
            value={form.studentName}
            onChange={(e) => setForm({ ...form, studentName: e.target.value })}
            placeholder="Prospective student's name"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="admClass" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Applying for Class <span className="text-red-700">*</span>
          </label>
          <select
            id="admClass"
            required
            value={form.applyingClass}
            onChange={(e) => setForm({ ...form, applyingClass: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          >
            <option value="">Select class</option>
            {CLASS_OPTIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="admDob" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Date of Birth
          </label>
          <input
            id="admDob"
            type="date"
            value={form.dob}
            onChange={(e) => setForm({ ...form, dob: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          />
        </div>
        <div>
          <label htmlFor="admPhone" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Mobile Number <span className="text-red-700">*</span>
          </label>
          <input
            id="admPhone"
            type="tel"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="10-digit mobile"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E] tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="admEmail" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Email Address
          </label>
          <input
            id="admEmail"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="parent@example.com"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          />
        </div>
        <div>
          <label htmlFor="admPrev" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Current / Previous School (if applicable)
          </label>
          <input
            id="admPrev"
            type="text"
            value={form.previousSchool}
            onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
            placeholder="School name & city"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="admMsg" className="block text-sm font-medium text-[#14221E] mb-1.5">
          Questions or Campus Visit Preference
        </label>
        <textarea
          id="admMsg"
          rows={3}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Optional details about stream preference, transport need, or preferred visit timing."
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md text-[#14221E]"
        />
      </div>

      <div className="flex items-start gap-2.5">
        <input
          id="admConsent"
          type="checkbox"
          checked={form.consent}
          onChange={(e) => setForm({ ...form, consent: e.target.checked })}
          className="mt-1 h-4 w-4 rounded border-[#D7D1C5] text-[#14332B]"
        />
        <label htmlFor="admConsent" className="text-xs text-[#4A5A54] leading-relaxed">
          I authorise {schoolProfile.name} Admissions Desk to contact me regarding this enquiry.
        </label>
      </div>

      {result && (
        <div
          role={result.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-md border text-sm flex items-start gap-3 ${
            result.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {result.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium">{result.message}</p>
            {result.referenceId && (
              <p className="mt-1 text-xs font-mono text-emerald-800">
                Reference ID: {result.referenceId} (Save this ID to track your enquiry status below)
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#14332B] hover:bg-[#0C211C] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors"
      >
        <Send className="w-4 h-4" aria-hidden="true" />
        {submitting ? 'Submitting Enquiry...' : 'Submit Admission Enquiry'}
      </button>
    </form>
  );
}

export function AdmissionStatusLookup() {
  const [ref, setRef] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [appData, setAppData] = useState<{
    referenceId: string;
    studentName: string;
    parentName: string;
    applyingClass: string;
    status: string;
    officeNotes: string;
    createdAt: string;
    updatedAt: string;
  } | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAppData(null);
    if (!ref.trim() || phone.replace(/\D/g, '').length < 4) {
      setError('Please enter both Reference ID and registered phone digits.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(
        `/api/enquiries/admission-status?ref=${encodeURIComponent(ref.trim())}&phone=${encodeURIComponent(phone.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No matching record found.');
      } else {
        setAppData(data.application);
      }
    } catch {
      setError('Could not reach admission status server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="Reference ID (e.g. VVPS-ADM-A1B2C3)"
          className="sm:col-span-5 px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md font-mono"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Registered phone number"
          className="sm:col-span-4 px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md tabular-nums"
        />
        <button
          type="submit"
          disabled={busy}
          className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1D5C48] hover:bg-[#14332B] text-white text-sm font-semibold rounded-md transition-colors"
        >
          <Search className="w-4 h-4" />
          {busy ? 'Checking...' : 'Check Status'}
        </button>
      </form>
      {error && <p className="text-xs text-red-700">{error}</p>}
      {appData && (
        <div className="p-4 rounded-md bg-white border border-[#E4DFD4] space-y-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold text-[#14332B]">{appData.referenceId}</span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#1D5C48]">
              Status: {appData.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-[#14221E]">
            Applicant: <span className="font-semibold">{appData.studentName}</span> · {appData.applyingClass}
          </p>
          <p className="text-xs text-[#4A5A54]">Parent: {appData.parentName} · Submitted {appData.createdAt.slice(0, 10)}</p>
          {appData.officeNotes && (
            <p className="text-xs text-[#14332B] pt-2 border-t border-[#E4DFD4]">
              Admissions Desk Note: {appData.officeNotes}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ContactForm() {
  const { schoolProfile } = useSiteData();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    subject: 'General School Enquiry',
    message: '',
    consent: false,
    _gotcha: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    const digits = form.phone.replace(/\D/g, '');
    if (form.name.trim().length < 2) {
      setResult({ type: 'error', message: 'Please enter your name.' });
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setResult({ type: 'error', message: 'Please enter a valid 10-digit phone number.' });
      return;
    }
    if (form.message.trim().length < 10) {
      setResult({ type: 'error', message: 'Please write a message of at least 10 characters.' });
      return;
    }
    if (!form.consent) {
      setResult({ type: 'error', message: 'Please confirm consent before submitting.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ type: 'error', message: data.error || 'Could not submit your message.' });
      } else {
        setResult({ type: 'success', message: data.message, referenceId: data.referenceId });
        setForm({ name: '', phone: '', email: '', subject: 'General School Enquiry', message: '', consent: false, _gotcha: '' });
      }
    } catch {
      setResult({ type: 'error', message: `Network error. Please email ${schoolProfile.primaryEmail}.` });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="conName" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Your Name <span className="text-red-700">*</span>
          </label>
          <input
            id="conName"
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full name"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md"
          />
        </div>
        <div>
          <label htmlFor="conPhone" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Phone Number <span className="text-red-700">*</span>
          </label>
          <input
            id="conPhone"
            type="tel"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="10-digit phone number"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="conEmail" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Email Address
          </label>
          <input
            id="conEmail"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md"
          />
        </div>
        <div>
          <label htmlFor="conSubject" className="block text-sm font-medium text-[#14221E] mb-1.5">
            Subject
          </label>
          <select
            id="conSubject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md"
          >
            <option>General School Enquiry</option>
            <option>Admissions &amp; Campus Visit</option>
            <option>Transport &amp; Route Availability</option>
            <option>Mandatory Disclosure / Documents</option>
            <option>Parent Communication</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="conMessage" className="block text-sm font-medium text-[#14221E] mb-1.5">
          Message <span className="text-red-700">*</span>
        </label>
        <textarea
          id="conMessage"
          rows={4}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="How can the School Office assist you?"
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D7D1C5] rounded-md"
        />
      </div>

      <div className="flex items-start gap-2.5">
        <input
          id="conConsent"
          type="checkbox"
          checked={form.consent}
          onChange={(e) => setForm({ ...form, consent: e.target.checked })}
          className="mt-1 h-4 w-4 rounded border-[#D7D1C5] text-[#14332B]"
        />
        <label htmlFor="conConsent" className="text-xs text-[#4A5A54] leading-relaxed">
          I consent to {schoolProfile.name} recording this message to respond to my query.
        </label>
      </div>

      {result && (
        <div
          role={result.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-md border text-sm flex items-start gap-3 ${
            result.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {result.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-medium">{result.message}</p>
            {result.referenceId && (
              <p className="mt-1 text-xs font-mono text-emerald-800">Reference ID: {result.referenceId}</p>
            )}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#14332B] hover:bg-[#0C211C] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors"
      >
        <Send className="w-4 h-4" />
        {submitting ? 'Sending Message...' : 'Send Message'}
      </button>
    </form>
  );
}
