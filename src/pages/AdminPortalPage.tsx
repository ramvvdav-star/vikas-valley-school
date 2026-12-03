import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, LogOut, Megaphone, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

interface EnquiryRecord {
  id: string;
  type: 'admission' | 'contact';
  createdAt: string;
  parentName?: string;
  studentName?: string;
  applyingClass?: string;
  name?: string;
  subject?: string;
  phone: string;
  email: string;
  message: string;
}

export default function AdminPortalPage() {
  const { announcement, notices, testimonials, schoolProfile, refresh } = useSiteData();
  usePageMeta({
    title: `Staff CMS Desk | ${schoolProfile.name}`,
    description: `Quick CMS & public website management desk for ${schoolProfile.name}.`,
  });

  const [authMode, setAuthMode] = useState<'loading' | 'needs_setup' | 'claimed' | 'env_configured'>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const [annForm, setAnnForm] = useState(announcement);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    category: 'Academic' as 'Admission' | 'Governance' | 'Academic' | 'Compliance',
    summary: '',
    body: '',
    pinned: false,
  });
  const [testForm, setTestForm] = useState({ authorName: '', role: '', quote: '' });

  useEffect(() => {
    setAnnForm(announcement);
  }, [announcement]);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setAuthMode(d.authMode || 'claimed'))
      .catch(() => setAuthMode('claimed'));
  }, []);

  const loadProtectedData = useCallback(async (authToken: string) => {
    try {
      const res = await fetch('/api/admin/enquiries', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        setEnquiries(Array.isArray(d.enquiries) ? d.enquiries : []);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (password.length < 8) {
      setAuthError('Choose a passcode of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Setup failed.');
      } else {
        setToken(data.token);
        setAuthMode(data.authMode || 'claimed');
        setPassword('');
        setConfirmPassword('');
        await loadProtectedData(data.token);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid passcode.');
      } else {
        setToken(data.token);
        setPassword('');
        await loadProtectedData(data.token);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/announcement', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(annForm),
    });
    if (res.ok) {
      await refresh();
      setFeedbackMsg('Top announcement banner updated.');
    }
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/notices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(noticeForm),
    });
    if (res.ok) {
      setNoticeForm({ title: '', category: 'Academic', summary: '', body: '', pinned: false });
      await refresh();
      setFeedbackMsg('Public circular published.');
    }
  };

  const handleDeleteNotice = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/notices/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) await refresh();
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/testimonials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(testForm),
    });
    if (res.ok) {
      setTestForm({ authorName: '', role: '', quote: '' });
      await refresh();
      setFeedbackMsg('Parent testimonial added.');
    }
  };

  return (
    <div>
      <PageHero
        kicker="Website Administration"
        title={`${schoolProfile.shortName} Website CMS Desk`}
        description="Quick public website announcement, notice board, and enquiry desk. For the complete four-portal school ERP (students, teachers, parents, timetable generator, transport, library, fees, and profile CMS), use Admin ERP Portal."
        breadcrumbs={[{ label: 'CMS Desk' }]}
      />

      <section className="py-12 lg:py-16 bg-[#F7F5F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-[#14221E]">
              <strong className="text-[#14332B]">Looking for the Full School ERP?</strong> Manage students, classes, automatic timetables, transport, library, fees, and school profile placeholders inside the unified ERP.
            </div>
            <Link
              to="/portal/login"
              className="px-4 py-2.5 bg-[#1D5C48] hover:bg-[#14332B] text-white text-xs font-semibold rounded-md whitespace-nowrap"
            >
              Open Full 4-Portal ERP →
            </Link>
          </div>

          {!token ? (
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-10 max-w-md mx-auto">
              <div className="flex items-center gap-2.5 text-[#14332B] mb-4">
                <Lock className="w-5 h-5 text-[#B8862D]" />
                <h2 className="font-serif text-xl font-semibold">
                  {authMode === 'needs_setup' ? 'Claim Staff CMS Passcode' : 'CMS Staff Sign-In'}
                </h2>
              </div>
              {authMode === 'needs_setup' ? (
                <form onSubmit={handleBootstrap} className="space-y-4">
                  <p className="text-xs text-[#4A5A54]">First-time setup: create an 8+ character staff passcode for the quick CMS desk.</p>
                  <input
                    type="password"
                    placeholder="New passcode (8+ chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <input
                    type="password"
                    placeholder="Confirm passcode"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  {authError && <p className="text-xs text-red-700">{authError}</p>}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#14332B] text-white text-sm font-semibold rounded-md"
                  >
                    {busy ? 'Saving...' : 'Claim & Open CMS'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <input
                    type="password"
                    placeholder="Enter staff CMS passcode"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  {authError && <p className="text-xs text-red-700">{authError}</p>}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#14332B] text-white text-sm font-semibold rounded-md"
                  >
                    {busy ? 'Verifying...' : 'Sign In'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex items-center justify-between bg-white border border-[#E4DFD4] rounded-md p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-[#14332B]">
                  <ShieldCheck className="w-4 h-4 text-[#1D5C48]" />
                  CMS Staff Session Active
                  {feedbackMsg && <span className="ml-3 text-xs text-emerald-700">· {feedbackMsg}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => setToken(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14332B] hover:text-red-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>

              <form onSubmit={handleSaveAnnouncement} className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-4">
                <h3 className="font-serif text-lg font-semibold text-[#14332B] flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#B8862D]" />
                  Announcement Banner
                </h3>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={annForm.enabled}
                    onChange={(e) => setAnnForm({ ...annForm, enabled: e.target.checked })}
                  />
                  Display top announcement ribbon
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={annForm.label}
                    onChange={(e) => setAnnForm({ ...annForm, label: e.target.value })}
                    placeholder="Label"
                    className="px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <input
                    type="text"
                    value={annForm.linkTo}
                    onChange={(e) => setAnnForm({ ...annForm, linkTo: e.target.value })}
                    placeholder="Path e.g. /admissions"
                    className="px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <input
                  type="text"
                  value={annForm.text}
                  onChange={(e) => setAnnForm({ ...annForm, text: e.target.value })}
                  placeholder="Banner announcement text"
                  className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                />
                <button type="submit" className="px-4 py-2 bg-[#14332B] text-white text-xs font-semibold rounded-md">
                  Save Announcement
                </button>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={handleAddNotice} className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3">
                  <h3 className="font-serif text-lg font-semibold text-[#14332B]">Publish Public Notice</h3>
                  <input
                    type="text"
                    required
                    placeholder="Notice title"
                    value={noticeForm.title}
                    onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <select
                    value={noticeForm.category}
                    onChange={(e) =>
                      setNoticeForm({
                        ...noticeForm,
                        category: e.target.value as 'Admission' | 'Governance' | 'Academic' | 'Compliance',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  >
                    <option value="Admission">Admission</option>
                    <option value="Academic">Academic</option>
                    <option value="Governance">Governance</option>
                    <option value="Compliance">Compliance</option>
                  </select>
                  <textarea
                    rows={2}
                    required
                    placeholder="Summary"
                    value={noticeForm.summary}
                    onChange={(e) => setNoticeForm({ ...noticeForm, summary: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <textarea
                    rows={3}
                    placeholder="Full circular text (optional)"
                    value={noticeForm.body}
                    onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14332B] text-white text-xs font-semibold rounded-md"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Publish Notice
                  </button>
                </form>

                <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3">
                  <h3 className="font-serif text-lg font-semibold text-[#14332B]">Active Public Circulars ({notices.length})</h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {notices.map((n) => (
                      <div key={n.id} className="p-3 bg-[#F7F5F0] rounded-md flex items-start justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold text-[#14332B]">{n.title}</div>
                          <div className="text-[#4A5A54]">{n.category} · {n.date}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteNotice(n.id)}
                          aria-label={`Delete ${n.title}`}
                          className="text-red-700 hover:text-red-900 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={handleAddTestimonial} className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-[#14332B]">
                  Add Parent Testimonial ({testimonials.length} active)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Parent / Guardian Name"
                    value={testForm.authorName}
                    onChange={(e) => setTestForm({ ...testForm, authorName: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Role (e.g. Parent of Class V Student)"
                    value={testForm.role}
                    onChange={(e) => setTestForm({ ...testForm, role: e.target.value })}
                    className="px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Quote"
                  value={testForm.quote}
                  onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                />
                <button type="submit" className="px-4 py-2 bg-[#14332B] text-white text-xs font-semibold rounded-md">
                  Publish Testimonial
                </button>
              </form>

              <div className="bg-white border border-[#E4DFD4] rounded-md p-6 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-[#14332B]">Recent Enquiries ({enquiries.length})</h3>
                {enquiries.length === 0 ? (
                  <p className="text-sm text-[#4A5A54]">No enquiries logged yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="p-3.5 bg-[#F7F5F0] rounded-md text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#14332B]">{enq.id}</span>
                          <span className="text-[#4A5A54] uppercase">{enq.type} · {enq.createdAt.slice(0, 10)}</span>
                        </div>
                        <div className="font-medium text-[#14221E]">
                          {enq.type === 'admission'
                            ? `${enq.studentName} (Parent: ${enq.parentName}) · Class ${enq.applyingClass}`
                            : `${enq.name} · ${enq.subject}`}
                        </div>
                        <div className="text-[#4A5A54]">{enq.phone} {enq.email ? `· ${enq.email}` : ''}</div>
                        {enq.message && <p className="text-[#14221E] pt-1">{enq.message}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
