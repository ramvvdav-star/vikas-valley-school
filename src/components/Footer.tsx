import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { VVPS_ASSETS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';

export function Footer() {
  const { schoolProfile } = useSiteData();

  return (
    <footer className="bg-[#0C211C] text-slate-200 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src={VVPS_ASSETS.crest}
                alt={`${schoolProfile.name} Crest`}
                className="h-12 w-12 object-cover bg-white rounded-full p-0.5 shrink-0"
              />
              <div>
                <p className="font-serif text-xl font-semibold text-white leading-tight">{schoolProfile.name}</p>
                <p className="text-xs tracking-wider text-[#D8A84E] font-medium mt-0.5">{schoolProfile.motto}</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              {schoolProfile.tagline} Integrated K–12 learning community fostering intellectual curiosity, character,
              and modern academic capabilities.
            </p>
            <div className="text-xs text-slate-400 space-y-1">
              <p>Affiliation: {schoolProfile.affiliationNumber}</p>
              <p>School Code: {schoolProfile.schoolCode}</p>
              <p>Managed by: {schoolProfile.managingTrust}</p>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-widest text-[#D8A84E] mb-4">
              Institution
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/academics" className="hover:text-white transition-colors">Academics</Link></li>
              <li><Link to="/admissions" className="hover:text-white transition-colors">Admissions</Link></li>
              <li><Link to="/student-life" className="hover:text-white transition-colors">Student Life</Link></li>
              <li><Link to="/mandatory-disclosure" className="hover:text-white transition-colors">Public Disclosure</Link></li>
              <li><Link to="/careers" className="hover:text-white transition-colors">Careers</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-widest text-[#D8A84E] mb-4">
              Campus &amp; Resources
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/facilities" className="hover:text-white transition-colors">Campus Facilities</Link></li>
              <li><Link to="/gallery" className="hover:text-white transition-colors">Photo Gallery</Link></li>
              <li><Link to="/notices" className="hover:text-white transition-colors">Notices &amp; Circulars</Link></li>
              <li><Link to="/events" className="hover:text-white transition-colors">Events Calendar</Link></li>
              <li><Link to="/news" className="hover:text-white transition-colors">News &amp; Updates</Link></li>
              <li><Link to="/downloads" className="hover:text-white transition-colors">Downloads</Link></li>
              <li><Link to="/faqs" className="hover:text-white transition-colors">FAQs</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-widest text-[#D8A84E] mb-4">
              Contact &amp; Portals
            </h2>
            <div className="space-y-3 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D8A84E] shrink-0 mt-1" aria-hidden="true" />
                <span>{schoolProfile.campusAddress}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#D8A84E] shrink-0 mt-1" aria-hidden="true" />
                <span className="tabular-nums">{schoolProfile.primaryPhone}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#D8A84E] shrink-0 mt-1" aria-hidden="true" />
                <span>{schoolProfile.primaryEmail}</span>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3 text-xs">
              <Link to="/portal/login" className="px-3.5 py-2 bg-[#1D5C48] hover:bg-[#14332B] text-white font-semibold rounded-md transition-colors">
                ERP Portal Login
              </Link>
              <Link to="/contact" className="px-3.5 py-2 border border-white/20 hover:border-white text-slate-200 rounded-md transition-colors">
                Contact Desk
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} {schoolProfile.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/mandatory-disclosure" className="hover:text-white transition-colors">Disclosures</Link>
            <Link to="/portal/login" className="hover:text-white transition-colors">Staff &amp; Family Portals</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
