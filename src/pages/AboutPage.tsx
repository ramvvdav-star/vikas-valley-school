import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CORE_VALUES, FACILITIES, VVPS_ASSETS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { ResilientImage } from '../components/ResilientImage';

export function AboutPage() {
  const { schoolProfile, homepage, achievements } = useSiteData();

  usePageMeta({
    title: 'About Us',
    description: `History, vision, mission, core values, leadership desk, and infrastructure overview of ${schoolProfile.name}.`,
    path: '/about',
  });

  return (
    <div>
      <PageHero
        kicker="Institutional Identity"
        title={`About ${schoolProfile.name}`}
        description="Discover our educational philosophy, guiding values, leadership messages, and commitment to holistic K–12 scholarship."
        breadcrumbs={[{ label: 'About Us' }]}
      />

      {/* School Overview & History */}
      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Overview &amp; Heritage</p>
            <h2 className="font-serif text-3xl font-semibold text-[#14332B]">
              A Balanced Sanctuary of Scholarship and Character
            </h2>
            <p className="text-base text-[#4A5A54] leading-relaxed">{homepage.welcomeBody}</p>
            <div className="pt-4 border-t border-[#E4DFD4] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#4A5A54]">Managing Trust / Society</p>
                <p className="font-medium text-[#14332B] mt-0.5">{schoolProfile.managingTrust}</p>
              </div>
              <div>
                <p className="text-xs text-[#4A5A54]">Establishment Record</p>
                <p className="font-medium text-[#14332B] mt-0.5">{schoolProfile.foundedLabel}</p>
              </div>
              <div>
                <p className="text-xs text-[#4A5A54]">Affiliation &amp; Code</p>
                <p className="font-medium text-[#14332B] mt-0.5">
                  {schoolProfile.affiliationNumber} · {schoolProfile.schoolCode}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A5A54]">School Motto</p>
                <p className="font-medium text-[#14332B] mt-0.5">{schoolProfile.motto}</p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-lg overflow-hidden border border-[#E4DFD4] bg-white">
              <ResilientImage
                src={VVPS_ASSETS.campusHero}
                alt="Vikas Valley Public School architectural campus courtyard"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Vision, Mission & Educational Philosophy */}
      <section className="py-14 sm:py-20 bg-white border-y border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-7 rounded-lg bg-[#F7F5F0] border border-[#E4DFD4] space-y-3">
              <p className="text-xs font-semibold text-[#1D5C48]">Our Vision</p>
              <h3 className="font-serif text-2xl font-semibold text-[#14332B]">Looking Forward</h3>
              <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">{homepage.vision}</p>
            </div>
            <div className="p-7 rounded-lg bg-[#F7F5F0] border border-[#E4DFD4] space-y-3">
              <p className="text-xs font-semibold text-[#1D5C48]">Our Mission</p>
              <h3 className="font-serif text-2xl font-semibold text-[#14332B]">Daily Commitment</h3>
              <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">{homepage.mission}</p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="font-serif text-3xl font-semibold text-[#14332B]">Core Institutional Values</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {CORE_VALUES.map((val) => (
                <div key={val.number} className="p-5 rounded-lg border border-[#E4DFD4] bg-white space-y-2">
                  <p className="font-mono text-xs font-semibold text-[#B8862D]">{val.number}.</p>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B]">{val.title}</h3>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{val.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Principal's Desk & Management Message */}
      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <article className="bg-white p-7 sm:p-8 rounded-lg border border-[#E4DFD4] space-y-4">
            <p className="text-xs font-semibold text-[#1D5C48]">Principal&apos;s Desk</p>
            <h2 className="font-serif text-2xl font-semibold text-[#14332B]">From the Principal</h2>
            <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">{schoolProfile.principalMessage}</p>
            <div className="pt-4 border-t border-[#E4DFD4]">
              <p className="font-semibold text-sm text-[#14332B]">{schoolProfile.principalName}</p>
              <p className="text-xs text-[#4A5A54]">{schoolProfile.principalQualification}</p>
            </div>
          </article>

          <article className="bg-white p-7 sm:p-8 rounded-lg border border-[#E4DFD4] space-y-4">
            <p className="text-xs font-semibold text-[#1D5C48]">Governance &amp; Stewardship</p>
            <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Management Message</h2>
            <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">{schoolProfile.managementMessage}</p>
            <div className="pt-4 border-t border-[#E4DFD4]">
              <p className="font-semibold text-sm text-[#14332B]">{schoolProfile.managingTrust}</p>
              <p className="text-xs text-[#4A5A54]">Board of Governors · {schoolProfile.name}</p>
            </div>
          </article>
        </div>
      </section>

      {/* Infrastructure & Achievements Overview */}
      <section className="py-14 sm:py-20 bg-white border-t border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">Infrastructure Overview</h2>
            <p className="text-sm text-[#4A5A54] leading-relaxed">
              Our campus supports ten integrated learning and wellness domains—from smart classrooms and composite science
              laboratories to athletics tracks, library halls, and supervised transport.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {FACILITIES.map((f) => (
                <Link
                  key={f.slug}
                  to={`/facilities/${f.slug}`}
                  className="text-sm font-medium text-[#14332B] hover:text-[#1D5C48] py-1.5 border-b border-[#E4DFD4] flex items-center justify-between"
                >
                  <span>{f.shortTitle}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#B8862D]" />
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">School Achievements</h2>
            <div className="space-y-3">
              {achievements.map((ach) => (
                <div key={ach.id} className="p-4 rounded-lg bg-[#F7F5F0] border border-[#E4DFD4] space-y-1">
                  <div className="flex justify-between text-xs text-[#1D5C48] font-semibold">
                    <span>{ach.category}</span>
                    <span className="tabular-nums">{ach.year}</span>
                  </div>
                  <p className="font-serif text-base font-semibold text-[#14332B]">{ach.title}</p>
                  <p className="text-xs text-[#4A5A54]">{ach.studentOrTeam} — {ach.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
