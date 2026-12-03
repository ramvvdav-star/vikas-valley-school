import { Link } from 'react-router-dom';
import { Award, CheckCircle2 } from 'lucide-react';
import { STUDENT_LIFE_SECTIONS, VVPS_ASSETS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { ResilientImage } from '../components/ResilientImage';

export function StudentLifePage() {
  const { schoolProfile, achievements } = useSiteData();

  usePageMeta({
    title: 'Student Life & Co-Curriculars',
    description: `Sports, cultural activities, competitions, celebrations, educational trips, clubs, and student achievements at ${schoolProfile.name}.`,
    path: '/student-life',
  });

  return (
    <div>
      <PageHero
        kicker="Beyond the Classroom"
        title="Student Life, Clubs &amp; Athletics"
        description="A vibrant calendar of sports, performing arts, clubs, educational excursions, and leadership avenues shaping confident young citizens."
        breadcrumbs={[{ label: 'Student Life' }]}
      />

      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-lg overflow-hidden border border-[#E4DFD4] bg-white">
                <ResilientImage
                  src={VVPS_ASSETS.sportsCampus}
                  alt="Students competing on the Vikas Valley athletics track and sports ground"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 bg-white p-7 sm:p-8 rounded-lg border border-[#E4DFD4] flex flex-col justify-center space-y-4">
              <p className="text-xs font-semibold text-[#1D5C48]">Four-House Spirit</p>
              <h2 className="font-serif text-3xl font-semibold text-[#14332B]">
                Balancing Rigorous Study with Active Campus Culture
              </h2>
              <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">
                Every student participates in structured house activities, morning athletics, literary societies, and
                community service projects—cultivating teamwork, resilience, and creative expression.
              </p>
              <div className="pt-2">
                <Link
                  to="/events"
                  className="inline-flex items-center px-4 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md hover:bg-[#0C211C]"
                >
                  View Upcoming Campus Events
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {STUDENT_LIFE_SECTIONS.map((sec) => (
              <div key={sec.id} className="bg-white p-6 rounded-lg border border-[#E4DFD4] space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#B8862D]">{sec.kicker}</p>
                  <h3 className="font-serif text-xl font-semibold text-[#14332B] mt-1">{sec.title}</h3>
                </div>
                <p className="text-sm text-[#4A5A54] leading-relaxed">{sec.summary}</p>
                <ul className="space-y-1.5 pt-2 border-t border-[#E4DFD4]">
                  {sec.activities.map((a) => (
                    <li key={a} className="flex items-center gap-2 text-xs text-[#14221E]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1D5C48] shrink-0" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Student Achievements */}
          <div className="bg-white p-7 sm:p-8 rounded-lg border border-[#E4DFD4] space-y-6">
            <div className="flex items-center gap-2.5 text-[#14332B]">
              <Award className="w-5 h-5 text-[#B8862D]" />
              <h2 className="font-serif text-2xl font-semibold">Recent Student Achievements</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {achievements.map((ach) => (
                <div key={ach.id} className="p-4 rounded-md bg-[#F7F5F0] border border-[#E4DFD4] space-y-1.5">
                  <p className="text-xs font-semibold text-[#1D5C48]">{ach.category} · {ach.year}</p>
                  <h3 className="font-serif text-base font-semibold text-[#14332B]">{ach.title}</h3>
                  <p className="text-xs font-medium text-[#14221E]">{ach.studentOrTeam}</p>
                  <p className="text-xs text-[#4A5A54]">{ach.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
