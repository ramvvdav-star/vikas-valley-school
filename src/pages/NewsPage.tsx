import { Award, Newspaper } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function NewsPage() {
  const { news, achievements, schoolProfile } = useSiteData();

  usePageMeta({
    title: `News & Student Achievements | ${schoolProfile.name}`,
    description: `Campus dispatches, academic initiatives, and student recognition highlights from ${schoolProfile.name}.`,
  });

  return (
    <div>
      <PageHero
        kicker="Campus Dispatches"
        title="News, Updates & Achievements"
        description="Highlights of campus initiatives, student societies, laboratory upgrades, and recognition milestones across academics, sports, and arts."
        breadcrumbs={[{ label: 'News & Achievements' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <Newspaper className="w-5 h-5 text-[#1D5C48]" />
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">School News &amp; Initiatives</h2>
            </div>

            {news.length === 0 ? (
              <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-sm text-[#4A5A54]">
                No campus dispatches published yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {news.map((item) => (
                  <article key={item.id} className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-8">
                    <div className="flex items-center justify-between gap-2 text-xs mb-3">
                      <span className="font-semibold text-[#B8862D] uppercase tracking-wider">{item.category}</span>
                      <span className="text-[#4A5A54]">
                        {item.date} {item.isDemo ? '· Demo Entry' : ''}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#14332B]">{item.title}</h3>
                    <p className="mt-2 text-sm font-medium text-[#1D5C48]">{item.summary}</p>
                    <p className="mt-3 text-sm text-[#4A5A54] leading-relaxed">{item.body}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="pt-10 border-t border-[#E4DFD4]">
            <div className="flex items-center gap-2.5 mb-6">
              <Award className="w-5 h-5 text-[#B8862D]" />
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">Student Achievements</h2>
            </div>

            {achievements.length === 0 ? (
              <div className="bg-white border border-[#E4DFD4] rounded-md p-8 text-sm text-[#4A5A54]">
                Student achievement highlights will appear here once updated by School Administration.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {achievements.map((ach) => (
                  <article key={ach.id} className="bg-white border border-[#E4DFD4] rounded-md p-6">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-[#1D5C48]">{ach.category}</span>
                      <span className="font-mono text-[#4A5A54]">{ach.year}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#14332B]">{ach.title}</h3>
                    <p className="mt-1.5 text-xs font-medium text-[#B8862D]">{ach.studentOrTeam}</p>
                    <p className="mt-3 text-sm text-[#4A5A54] leading-relaxed">{ach.description}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
