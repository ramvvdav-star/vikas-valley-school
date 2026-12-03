import { Link } from 'react-router-dom';
import { BookOpen, Calendar, CheckCircle2, ClipboardList, FileText } from 'lucide-react';
import { ACADEMIC_WINGS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { ResilientImage } from '../components/ResilientImage';

export function AcademicsPage() {
  const { schoolProfile, events } = useSiteData();

  usePageMeta({
    title: 'Academics & Curriculum',
    description: `Academic philosophy, K–12 curriculum stages, teaching methodology, examination system, and learning resources at ${schoolProfile.name}.`,
    path: '/academics',
  });

  return (
    <div>
      <PageHero
        kicker="Academic Framework"
        title="Curriculum &amp; Teaching Methodology"
        description="Structured progression from Foundational discovery to Senior Secondary specialization, emphasizing conceptual clarity, practical inquiry, and regular formative feedback."
        breadcrumbs={[{ label: 'Academics' }]}
      />

      {/* Academic Philosophy & Teaching Methodology */}
      <section className="py-14 sm:py-16 bg-white border-b border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <BookOpen className="w-5 h-5 text-[#1D5C48]" />
            <h2 className="font-serif text-xl font-semibold text-[#14332B]">Academic Philosophy</h2>
            <p className="text-sm text-[#4A5A54] leading-relaxed">
              Instruction prioritizes deep comprehension over memorization, connecting foundational literacy and numeracy
              to experimentation, critical writing, and real-world synthesis.
            </p>
          </div>
          <div className="space-y-2">
            <ClipboardList className="w-5 h-5 text-[#1D5C48]" />
            <h2 className="font-serif text-xl font-semibold text-[#14332B]">Teaching Methodology</h2>
            <p className="text-sm text-[#4A5A54] leading-relaxed">
              Educators combine Socratic classroom dialogue, visual smart-board demonstrations, laboratory practicals,
              peer projects, and structured lesson plans tracked inside our Faculty ERP.
            </p>
          </div>
          <div className="space-y-2">
            <FileText className="w-5 h-5 text-[#1D5C48]" />
            <h2 className="font-serif text-xl font-semibold text-[#14332B]">Examination &amp; Assessment</h2>
            <p className="text-sm text-[#4A5A54] leading-relaxed">
              Balanced evaluation pairing continuous periodic assessments, practical notebooks, and term examinations,
              culminating in transparent published report cards in the Student &amp; Parent Portals.
            </p>
          </div>
        </div>
      </section>

      {/* Academic Wings */}
      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Grade-Wise Structure</p>
            <h2 className="font-serif text-3xl font-semibold text-[#14332B]">
              Five Integrated Educational Stages
            </h2>
          </div>

          <div className="space-y-8">
            {ACADEMIC_WINGS.map((wing, idx) => (
              <article
                key={wing.id}
                className="bg-white rounded-lg border border-[#E4DFD4] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                  <div className="h-64 lg:h-full">
                    <ResilientImage src={wing.image} alt={wing.imageAlt} className="w-full h-full object-cover" />
                  </div>
                </div>
                <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#1D5C48] font-semibold">
                    <span>{wing.grades}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#B8862D]">{wing.subtitle}</span>
                  </div>
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">{wing.title}</h3>
                  <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">{wing.summary}</p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                    {wing.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs sm:text-sm text-[#14221E]">
                        <CheckCircle2 className="w-4 h-4 text-[#1D5C48] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Academic Calendar & Learning Resources */}
      <section className="py-14 sm:py-16 bg-white border-t border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Academic &amp; Events Schedule</h2>
              <Link to="/events" className="text-xs font-semibold text-[#1D5C48] hover:underline">
                Full Events Calendar →
              </Link>
            </div>
            <div className="divide-y divide-[#E4DFD4] border border-[#E4DFD4] rounded-lg">
              {events.map((ev) => (
                <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1D5C48]">{ev.category}</p>
                    <p className="font-medium text-sm text-[#14332B]">{ev.title}</p>
                    <p className="text-xs text-[#4A5A54]">{ev.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#14332B] shrink-0 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#B8862D]" />
                    {ev.date}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F7F5F0] p-6 sm:p-7 rounded-lg border border-[#E4DFD4] space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Digital Learning Resources</h2>
              <p className="text-sm text-[#4A5A54] leading-relaxed">
                Enrolled students and parents can access chapter notes, worksheets, revision sets, and published exam
                date sheets directly inside the Student &amp; Parent ERP Portals.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/portal/login"
                className="px-4 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md hover:bg-[#0C211C]"
              >
                Open Student Portal
              </Link>
              <Link
                to="/downloads"
                className="px-4 py-2.5 border border-[#D7D1C5] bg-white text-[#14332B] text-xs font-semibold rounded-md hover:border-[#14332B]"
              >
                Academic Downloads
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
