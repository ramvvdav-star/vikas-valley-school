import { useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { EventItem, useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

const CATEGORIES: ('All' | EventItem['category'])[] = ['All', 'Academic', 'Cultural', 'Sports', 'Parent Interaction'];

export default function EventsPage() {
  const { events, schoolProfile } = useSiteData();
  const [filter, setFilter] = useState<'All' | EventItem['category']>('All');

  usePageMeta({
    title: `Events Calendar | ${schoolProfile.name}`,
    description: `Upcoming academic showcases, cultural celebrations, athletics meets, and parent interactions at ${schoolProfile.name}.`,
  });

  const filtered = filter === 'All' ? events : events.filter((e) => e.category === filter);

  return (
    <div>
      <PageHero
        kicker="Campus Calendar"
        title="Upcoming Events & Programmes"
        description="Scheduled academic exhibitions, inter-house sports meets, cultural mornings, and family interactions managed by the School Office."
        breadcrumbs={[{ label: 'Events Calendar' }]}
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
            <p className="text-xs text-[#4A5A54] tabular-nums">{filtered.length} scheduled event(s)</p>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-8 bg-white border border-[#E4DFD4] rounded-md p-10 text-center text-sm text-[#4A5A54]">
              No events currently listed in this category.
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((ev) => (
                <article key={ev.id} className="bg-white border border-[#E4DFD4] rounded-md p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-3">
                      <span className="font-semibold text-[#B8862D] uppercase tracking-wider">{ev.category}</span>
                      {ev.isDemo && <span className="text-[#4A5A54]">Sample Entry</span>}
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#14332B]">{ev.title}</h2>
                    <p className="mt-3 text-sm text-[#4A5A54] leading-relaxed">{ev.description}</p>
                  </div>

                  <dl className="mt-6 pt-4 border-t border-[#E4DFD4] space-y-2 text-xs text-[#14221E]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#1D5C48] shrink-0" />
                      <dd>{ev.date}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-[#1D5C48] shrink-0" />
                      <dd>{ev.time}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#1D5C48] shrink-0" />
                      <dd>{ev.venue}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
