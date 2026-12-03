import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { FACILITIES } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { ResilientImage } from '../components/ResilientImage';

export function FacilitiesPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { schoolProfile } = useSiteData();

  const selected = slug ? FACILITIES.find((f) => f.slug === slug) : undefined;

  usePageMeta({
    title: selected ? selected.title : 'Campus Facilities',
    description: selected
      ? `${selected.summary} — ${schoolProfile.name}`
      : `Explore smart classrooms, science and computer labs, library, sports complex, transport, medical infirmary, and safety systems at ${schoolProfile.name}.`,
    path: selected ? `/facilities/${selected.slug}` : '/facilities',
  });

  if (selected) {
    return (
      <div>
        <PageHero
          kicker={selected.specLabel}
          title={selected.title}
          description={selected.summary}
          breadcrumbs={[{ label: 'Facilities', to: '/facilities' }, { label: selected.shortTitle }]}
        />

        <section className="py-14 sm:py-20 bg-[#F7F5F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6">
                <div className="h-full min-h-[300px] rounded-lg overflow-hidden border border-[#E4DFD4] bg-white">
                  <ResilientImage src={selected.image} alt={selected.imageAlt} className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <h2 className="font-serif text-3xl font-semibold text-[#14332B]">Facility Highlights</h2>
                <p className="text-base text-[#4A5A54] leading-relaxed">{selected.description}</p>
                <ul className="space-y-3 pt-2">
                  {selected.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5 text-sm text-[#14221E]">
                      <CheckCircle2 className="w-4 h-4 text-[#1D5C48] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-4">
                  <Link
                    to="/facilities"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D5C48] hover:text-[#14332B]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to All Campus Facilities
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageHero
        kicker="Campus Infrastructure"
        title="Campus &amp; Learning Facilities"
        description="Ten purposeful learning, athletic, transport, wellness, and security systems engineered for student safety and intellectual curiosity."
        breadcrumbs={[{ label: 'Facilities' }]}
      />

      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          {FACILITIES.map((fac) => (
            <article
              key={fac.slug}
              className="bg-white rounded-lg border border-[#E4DFD4] overflow-hidden grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 min-h-[200px]">
                <ResilientImage src={fac.image} alt={fac.imageAlt} className="w-full h-full object-cover" />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#B8862D]">{fac.specLabel}</p>
                  <h2 className="font-serif text-xl font-semibold text-[#14332B]">{fac.title}</h2>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{fac.summary}</p>
                </div>
                <Link
                  to={`/facilities/${fac.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D5C48] hover:text-[#14332B]"
                >
                  Explore Details <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
