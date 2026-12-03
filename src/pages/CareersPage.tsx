import React, { useState } from 'react';
import { Briefcase, CheckCircle2, Send } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function CareersPage() {
  const { careers, schoolProfile } = useSiteData();
  const activeOpenings = careers.filter((c) => c.isActive);

  usePageMeta({
    title: `Careers & Faculty Recruitment | ${schoolProfile.name}`,
    description: `Explore teaching, STEM laboratory, and academic leadership career opportunities at ${schoolProfile.name}.`,
  });

  const [form, setForm] = useState({
    openingTitle: activeOpenings[0]?.title || 'Faculty / Academic Position',
    applicantName: '',
    phone: '',
    email: '',
    qualification: '',
    experienceYears: '',
    coverNote: '',
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string; ref?: string } | null>(null);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setBusy(true);
    try {
      const res = await fetch('/api/careers/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Could not submit application.' });
      } else {
        setStatus({ type: 'success', message: data.message, ref: data.referenceId });
        setForm({
          openingTitle: activeOpenings[0]?.title || 'Faculty / Academic Position',
          applicantName: '',
          phone: '',
          email: '',
          qualification: '',
          experienceYears: '',
          coverNote: '',
        });
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error submitting application.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHero
        kicker="Join Our Faculty"
        title={`Careers at ${schoolProfile.shortName}`}
        description="We welcome thoughtful educators, laboratory specialists, coaches, and administrators committed to student-centred learning."
        breadcrumbs={[{ label: 'Careers' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Current Openings</h2>
            {activeOpenings.length === 0 ? (
              <div className="bg-white border border-[#E4DFD4] rounded-md p-6 text-sm text-[#4A5A54]">
                No specific positions are highlighted at this moment. General applications may still be submitted using the form.
              </div>
            ) : (
              activeOpenings.map((job) => (
                <article key={job.id} className="bg-white border border-[#E4DFD4] rounded-md p-6">
                  <div className="flex items-center justify-between gap-2 text-xs mb-2">
                    <span className="font-semibold text-[#B8862D] uppercase tracking-wider">{job.department}</span>
                    <span className="text-[#4A5A54]">{job.type}</span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#14332B] flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[#1D5C48] shrink-0" />
                    {job.title}
                  </h3>
                  <p className="mt-2 text-xs font-medium text-[#14332B]">Qualification: {job.qualification}</p>
                  <p className="mt-2 text-sm text-[#4A5A54] leading-relaxed">{job.summary}</p>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, openingTitle: job.title }))}
                    className="mt-4 text-xs font-semibold text-[#1D5C48] hover:text-[#14332B] underline underline-offset-4"
                  >
                    Select this role in application form →
                  </button>
                </article>
              ))
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Faculty &amp; Staff Application</h2>
              <p className="mt-2 mb-6 text-sm text-[#4A5A54]">
                Applications are stored securely in the Administration HR &amp; Recruitment desk.
              </p>

              <form onSubmit={handleApply} className="space-y-4">
                <div>
                  <label htmlFor="carRole" className="block text-sm font-medium text-[#14221E] mb-1">
                    Position Applied For
                  </label>
                  <input
                    id="carRole"
                    type="text"
                    required
                    value={form.openingTitle}
                    onChange={(e) => setForm({ ...form, openingTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="carName" className="block text-sm font-medium text-[#14221E] mb-1">
                      Full Name *
                    </label>
                    <input
                      id="carName"
                      type="text"
                      required
                      value={form.applicantName}
                      onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="carPhone" className="block text-sm font-medium text-[#14221E] mb-1">
                      Mobile Number *
                    </label>
                    <input
                      id="carPhone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="carEmail" className="block text-sm font-medium text-[#14221E] mb-1">
                      Email Address *
                    </label>
                    <input
                      id="carEmail"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="carExp" className="block text-sm font-medium text-[#14221E] mb-1">
                      Years of Experience
                    </label>
                    <input
                      id="carExp"
                      type="text"
                      placeholder="e.g. 4 years"
                      value={form.experienceYears}
                      onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="carQual" className="block text-sm font-medium text-[#14221E] mb-1">
                    Academic &amp; Professional Qualifications *
                  </label>
                  <input
                    id="carQual"
                    type="text"
                    required
                    placeholder="e.g. M.Sc. Physics, B.Ed., CTET"
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="carNote" className="block text-sm font-medium text-[#14221E] mb-1">
                    Teaching Philosophy / Cover Note
                  </label>
                  <textarea
                    id="carNote"
                    rows={3}
                    value={form.coverNote}
                    onChange={(e) => setForm({ ...form, coverNote: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>

                {status && (
                  <div
                    className={`p-3.5 rounded-md border text-sm ${
                      status.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      {status.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
                      {status.message}
                    </div>
                    {status.ref && <p className="mt-1 text-xs font-mono">Reference ID: {status.ref}</p>}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#14332B] hover:bg-[#0C211C] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {busy ? 'Submitting...' : 'Submit Application'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
