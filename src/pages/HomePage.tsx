import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Mail, MapPin, Phone } from 'lucide-react';
import { motion } from 'motion/react';
import { ACADEMIC_WINGS, FACILITIES, VVPS_ASSETS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { ResilientImage } from '../components/ResilientImage';
import { AdmissionEnquiryForm } from '../components/EnquiryForms';
import { Lightbox } from '../components/Lightbox';

export function HomePage() {
  const { schoolProfile, homepage, notices, events, achievements, gallery, testimonials } = useSiteData();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  usePageMeta({
    title: `${schoolProfile.name} | Progressive K–12 Education`,
    description: `${schoolProfile.name} — ${schoolProfile.tagline} Explore academics, campus facilities, student life, admissions, and student/parent ERP portals.`,
    path: '/',
  });

  const featuredGallery = gallery.slice(0, 4);
  const featuredNotices = notices.slice(0, 3);
  const featuredEvents = events.slice(0, 3);
  const featuredFacilities = FACILITIES.slice(0, 6);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative bg-[#14332B] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={VVPS_ASSETS.campusHero}
            alt="Vikas Valley Public School landscaped campus and academic building"
            className="w-full h-full object-cover object-center opacity-35"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0C211C] via-[#14332B]/90 to-[#14332B]/55"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-6"
            >
              <p className="text-xs sm:text-sm font-medium tracking-wider text-[#D8A84E]">
                {schoolProfile.name} · {schoolProfile.motto}
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1] tracking-tight text-white max-w-2xl">
                {homepage.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                {homepage.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/admissions"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#D8A84E] hover:bg-[#c5963e] text-[#0C211C] text-sm font-bold rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Apply / Admission Enquiry
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/portal/login"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/25 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Student &amp; Parent Portals
                </Link>
              </div>

              <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span>{schoolProfile.affiliationBoard}</span>
                <span aria-hidden="true" className="text-[#D8A84E]">·</span>
                <span>{schoolProfile.tagline}</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 hidden sm:block"
            >
              <div className="bg-white/10 backdrop-blur-sm p-2.5 rounded-lg border border-white/15 shadow-2xl">
                <div className="aspect-[4/3] overflow-hidden rounded-md">
                  <ResilientImage
                    src={VVPS_ASSETS.smartClassroom}
                    alt="Interactive learning inside a Vikas Valley Public School smart classroom"
                    eager
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="pt-3 pb-1 px-2 flex items-center justify-between text-xs text-slate-200">
                  <span>Progressive K–12 Learning Studios</span>
                  <Link to="/academics" className="text-[#D8A84E] hover:text-white font-medium transition-colors">
                    Explore Curriculum →
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Academic Excellence Highlights Strip */}
      <section aria-label="School Highlights" className="bg-white border-b border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {homepage.excellenceHighlights.map((item) => (
              <div key={item.label} className="space-y-1">
                <p className="text-xs font-medium text-[#4A5A54]">{item.label}</p>
                <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B] tabular-nums">{item.value}</p>
                <p className="text-xs text-[#4A5A54] leading-snug">{item.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. School Introduction, Welcome & Vision/Mission */}
      <section className="py-16 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] overflow-hidden rounded-lg border border-[#E4DFD4] bg-white">
                <ResilientImage
                  src={VVPS_ASSETS.libraryHall}
                  alt="Students collaborating in the sunlit Vikas Valley Public School library"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#1D5C48] mb-2">
                  {homepage.welcomeTitle}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14332B] leading-tight">
                  {homepage.welcomeLead}
                </h2>
              </div>
              <p className="text-base text-[#4A5A54] leading-relaxed max-w-prose">
                {homepage.welcomeBody}
              </p>

              <div className="pt-4 border-t border-[#E4DFD4] grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B] mb-1.5">Our Vision</h3>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{homepage.vision}</p>
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B] mb-1.5">Our Mission</h3>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{homepage.mission}</p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D5C48] hover:text-[#14332B] transition-colors"
                >
                  Read About Our Philosophy &amp; Heritage
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Principal's Message & Why Choose Vikas Valley */}
      <section className="py-16 sm:py-20 bg-white border-y border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-5 bg-[#F7F5F0] p-7 sm:p-8 rounded-lg border border-[#E4DFD4] flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Principal&apos;s Desk</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">
                Message from the Principal
              </h2>
              <p className="text-sm sm:text-base text-[#14221E] leading-relaxed font-serif italic">
                &ldquo;{schoolProfile.principalMessage}&rdquo;
              </p>
            </div>
            <div className="pt-4 border-t border-[#E4DFD4] space-y-1">
              <p className="font-semibold text-sm text-[#14332B]">{schoolProfile.principalName}</p>
              <p className="text-xs text-[#4A5A54]">{schoolProfile.principalQualification}</p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#1D5C48] mb-2">Institutional Pillars</p>
              <h2 className="font-serif text-3xl font-semibold text-[#14332B]">
                Why Families Choose Vikas Valley
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {homepage.whyChoose.map((item, idx) => (
                <div key={item.title} className="p-5 rounded-lg border border-[#E4DFD4] bg-white space-y-2">
                  <p className="text-xs font-mono text-[#B8862D] font-semibold">0{idx + 1}.</p>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B]">{item.title}</h3>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Academic Programmes */}
      <section className="py-16 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Academic Progression</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14332B]">
                Cohesive K–12 Academic Programmes
              </h2>
            </div>
            <Link
              to="/academics"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D5C48] hover:text-[#14332B] whitespace-nowrap shrink-0"
            >
              View Full Curriculum <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {ACADEMIC_WINGS.map((wing) => (
              <div
                key={wing.id}
                className="bg-white p-5 rounded-lg border border-[#E4DFD4] flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <p className="text-xs font-mono font-semibold text-[#B8862D]">{wing.grades}</p>
                  <h3 className="font-serif text-lg font-semibold text-[#14332B] leading-snug">{wing.title}</h3>
                  <p className="text-xs text-[#4A5A54] leading-relaxed">{wing.summary}</p>
                </div>
                <Link
                  to="/academics"
                  className="text-xs font-semibold text-[#1D5C48] hover:text-[#14332B] inline-flex items-center gap-1"
                >
                  Explore Wing <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Campus Facilities */}
      <section className="py-16 sm:py-20 bg-white border-y border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Campus Environment</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14332B]">
                Purpose-Built Facilities for Inquiry &amp; Athletics
              </h2>
            </div>
            <Link
              to="/facilities"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D5C48] hover:text-[#14332B] whitespace-nowrap shrink-0"
            >
              All 10 Campus Facilities <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredFacilities.map((fac) => (
              <Link
                key={fac.slug}
                to={`/facilities/${fac.slug}`}
                className="group bg-[#F7F5F0] rounded-lg border border-[#E4DFD4] overflow-hidden hover:border-[#1D5C48] transition-colors flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#EBE7DD]">
                  <ResilientImage
                    src={fac.image}
                    alt={fac.imageAlt}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#4A5A54]">{fac.specLabel}</p>
                    <h3 className="font-serif text-xl font-semibold text-[#14332B] group-hover:text-[#1D5C48]">
                      {fac.title}
                    </h3>
                    <p className="text-sm text-[#4A5A54] leading-relaxed">{fac.summary}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Announcements, Events & Achievements */}
      <section className="py-16 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">Latest Notices</h2>
              <Link to="/notices" className="text-xs font-semibold text-[#1D5C48] hover:underline">
                All Notices →
              </Link>
            </div>
            <div className="divide-y divide-[#E4DFD4] bg-white rounded-lg border border-[#E4DFD4]">
              {featuredNotices.map((n) => (
                <Link key={n.id} to={`/notices/${n.id}`} className="block p-4 hover:bg-[#F7F5F0]/60 transition-colors space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#4A5A54]">
                    <span className="font-semibold text-[#1D5C48]">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{n.date}</span>
                  </div>
                  <p className="font-serif text-base font-semibold text-[#14332B]">{n.title}</p>
                  <p className="text-xs text-[#4A5A54] line-clamp-2">{n.summary}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">Upcoming Events</h2>
              <Link to="/events" className="text-xs font-semibold text-[#1D5C48] hover:underline">
                Events Calendar →
              </Link>
            </div>
            <div className="space-y-3">
              {featuredEvents.map((ev) => (
                <div key={ev.id} className="bg-white p-4 rounded-lg border border-[#E4DFD4] space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#4A5A54]">
                    <span className="font-semibold text-[#B8862D]">{ev.category}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {ev.date}
                    </span>
                  </div>
                  <h3 className="font-serif text-base font-semibold text-[#14332B]">{ev.title}</h3>
                  <p className="text-xs text-[#4A5A54]">{ev.venue} · {ev.time}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">Achievements</h2>
              <Link to="/news" className="text-xs font-semibold text-[#1D5C48] hover:underline">
                View All →
              </Link>
            </div>
            <div className="space-y-3">
              {achievements.slice(0, 3).map((ach) => (
                <div key={ach.id} className="bg-white p-4 rounded-lg border border-[#E4DFD4] space-y-1">
                  <p className="text-xs text-[#1D5C48] font-medium">{ach.category} · {ach.year}</p>
                  <p className="font-serif text-sm font-semibold text-[#14332B]">{ach.title}</p>
                  <p className="text-xs text-[#4A5A54]">{ach.studentOrTeam}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Gallery & Community Testimonials */}
      <section className="py-16 sm:py-20 bg-white border-y border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="space-y-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-3xl font-semibold text-[#14332B]">Life Around the Campus</h2>
              <Link to="/gallery" className="text-sm font-semibold text-[#1D5C48] hover:underline">
                Open Full Gallery →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredGallery.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="text-left group rounded-lg overflow-hidden border border-[#E4DFD4] bg-[#F7F5F0]"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <ResilientImage
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <p className="p-3 text-xs font-medium text-[#14221E] truncate">{photo.caption}</p>
                </button>
              ))}
            </div>
          </div>

          {testimonials.length > 0 && (
            <div className="pt-10 border-t border-[#E4DFD4] space-y-6">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14332B]">
                Parent &amp; Community Reflections
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {testimonials.slice(0, 2).map((t) => (
                  <blockquote key={t.id} className="p-6 rounded-lg bg-[#F7F5F0] border border-[#E4DFD4] space-y-3">
                    <p className="text-sm sm:text-base text-[#14221E] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                    <footer className="text-xs text-[#4A5A54]">
                      <span className="font-semibold text-[#14332B]">{t.authorName}</span> · {t.role}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 9. Admission Enquiry & Contact Strip */}
      <section className="py-16 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#1D5C48]">Admissions &amp; Campus Visits</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14332B]">
              Begin Your Child&apos;s Journey at Vikas Valley
            </h2>
            <p className="text-sm sm:text-base text-[#4A5A54] leading-relaxed">
              Submit an online admission enquiry to connect with our Admissions Desk and schedule a guided campus tour.
            </p>
            <div className="pt-4 border-t border-[#E4DFD4] space-y-3 text-sm text-[#14221E]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#1D5C48] shrink-0 mt-1" />
                <span>{schoolProfile.campusAddress}</span>
              </p>
              <p className="flex items-center gap-2.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#1D5C48] shrink-0" />
                <span>{schoolProfile.admissionsPhone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#1D5C48] shrink-0" />
                <span>{schoolProfile.admissionsEmail}</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-lg border border-[#E4DFD4]">
            <h3 className="font-serif text-xl font-semibold text-[#14332B] mb-5">Online Admission Enquiry</h3>
            <AdmissionEnquiryForm />
          </div>
        </div>
      </section>

      <Lightbox
        photos={featuredGallery}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onNavigate={(next) => setLightboxIdx(next)}
      />
    </div>
  );
}
