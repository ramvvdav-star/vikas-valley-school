import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, FileText, Pin } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { NoticeItem, useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

const CATEGORIES: ('All' | NoticeItem['category'])[] = ['All', 'Admission', 'Academic', 'Governance', 'Compliance'];

export default function NoticesPage() {
  const { id } = useParams<{ id?: string }>();
  const { notices, schoolProfile } = useSiteData();
  const [filter, setFilter] = useState<'All' | NoticeItem['category']>('All');

  const activeNotice = id ? notices.find((n) => n.id === id) : undefined;

  usePageMeta({
    title: activeNotice
      ? `${activeNotice.title} | Notices | ${schoolProfile.name}`
      : `Notices & Circulars | ${schoolProfile.name}`,
    description: activeNotice
      ? activeNotice.summary
      : `Official notices, admission circulars, academic announcements, and governance records from ${schoolProfile.name}.`,
  });

  if (id && !activeNotice) {
    return (
      <div>
        <PageHero
          kicker="Official Circulars"
          title="Notice Not Found"
          description="The requested circular may have been archived or removed by School Administration."
          breadcrumbs={[{ label: 'Notices', to: '/notices' }, { label: 'Not Found' }]}
        />
        <section className="py-16 bg-[#F7F5F0]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <Link
              to="/notices"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#14332B] text-white text-sm font-semibold rounded-md"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to All Notices
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (activeNotice) {
    return (
      <div>
        <PageHero
          kicker={`${activeNotice.category} Circular`}
          title={activeNotice.title}
          description={activeNotice.summary}
          breadcrumbs={[{ label: 'Notices', to: '/notices' }, { label: activeNotice.category }]}
        />
        <section className="py-14 bg-[#F7F5F0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#E4DFD4] text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#4A5A54]">
                  <Calendar className="w-3.5 h-3.5 text-[#1D5C48]" />
                  {activeNotice.date}
                </span>
                <span className="font-semibold uppercase tracking-wider text-[#B8862D]">
                  {activeNotice.category}
                </span>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-[#14221E] leading-relaxed">
                {activeNotice.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>

              {activeNotice.documentUrl && (
                <div className="mt-8 pt-6 border-t border-[#E4DFD4]">
                  <a
                    href={activeNotice.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1D5C48] hover:bg-[#14332B] text-white text-sm font-semibold rounded-md transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    {activeNotice.documentLabel || 'Open Attached Document'}
                  </a>
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-[#E4DFD4]">
                <Link
                  to="/notices"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#14332B] hover:text-[#1D5C48]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to All Notices
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const filtered = filter === 'All' ? notices : notices.filter((n) => n.category === filter);

  return (
    <div>
      <PageHero
        kicker="Official Circulars"
        title="Notices & Announcements"
        description={`Official admissions updates, academic schedules, and administrative circulars issued by ${schoolProfile.name}.`}
        breadcrumbs={[{ label: 'Notices' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E4DFD4]">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-4 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                    filter === cat
                      ? 'bg-[#14332B] text-white border-[#14332B]'
                      : 'bg-white text-[#14221E] border-[#E4DFD4] hover:border-[#14332B]/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#4A5A54] tabular-nums">{filtered.length} notice(s) published</p>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-8 bg-white border border-[#E4DFD4] rounded-md p-10 text-center text-sm text-[#4A5A54]">
              No notices published in this category yet. Administrators can post circulars in the Admin CMS.
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((n) => (
                <article
                  key={n.id}
                  className="bg-white border border-[#E4DFD4] rounded-md p-6 flex flex-col justify-between hover:border-[#1D5C48]/40 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-3">
                      <span className="font-semibold text-[#B8862D] uppercase tracking-wider">{n.category}</span>
                      <span className="text-[#4A5A54] flex items-center gap-1">
                        {n.pinned && <Pin className="w-3 h-3 text-[#14332B]" aria-hidden="true" />}
                        {n.date}
                      </span>
                    </div>
                    <h2 className="font-serif text-lg font-semibold text-[#14332B] leading-snug">{n.title}</h2>
                    <p className="mt-2.5 text-sm text-[#4A5A54] leading-relaxed">{n.summary}</p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-[#E4DFD4] flex items-center justify-between text-xs">
                    <span className="text-[#4A5A54]">{n.isNew ? 'Recent Circular' : 'Archive'}</span>
                    <Link
                      to={`/notices/${n.id}`}
                      className="font-semibold text-[#14332B] hover:text-[#1D5C48] whitespace-nowrap"
                    >
                      Read Full Notice →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
