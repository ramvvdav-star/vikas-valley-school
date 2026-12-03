import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { FACILITIES, VVPS_ASSETS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';

export function Navbar() {
  const { announcement, schoolProfile } = useSiteData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'academics' | 'campus' | 'community' | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#14332B] border-[#B8862D]'
        : 'text-[#14221E]/80 border-transparent hover:text-[#14332B] hover:border-[#1D5C48]/40'
    }`;

  return (
    <>
      {announcement.enabled && (
        <div className="bg-[#14332B] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-semibold text-[#D8A84E] shrink-0">{announcement.label}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <p className="text-slate-100 truncate">{announcement.text}</p>
            </div>
            <Link
              to={announcement.linkTo}
              className="font-semibold text-[#D8A84E] hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {announcement.linkLabel} →
            </Link>
          </div>
        </div>
      )}

      <header
        ref={navRef}
        className="sticky top-0 z-40 bg-[#F7F5F0]/95 backdrop-blur-md border-b border-[#E4DFD4]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[4.5rem] flex items-center justify-between gap-8">
          {/* Zone 1: Brand Crest + Single-Line Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-3 shrink-0 group"
            aria-label={`${schoolProfile.name} Home`}
          >
            <img
              src={VVPS_ASSETS.crest}
              alt={`${schoolProfile.name} Crest`}
              className="h-10 w-10 rounded-full object-cover border border-[#E4DFD4] shrink-0 bg-white"
            />
            <span className="font-serif text-base sm:text-lg font-semibold tracking-tight text-[#14332B] whitespace-nowrap shrink-0">
              {schoolProfile.name}
            </span>
          </Link>

          {/* Zone 2: Concise 5 Primary Links (with structured dropdowns) */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7">
            <NavLink to="/about" className={linkClass}>
              About
            </NavLink>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'academics'}
                onClick={() => setOpenDropdown(openDropdown === 'academics' ? null : 'academics')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#14221E]/80 hover:text-[#14332B] whitespace-nowrap shrink-0 py-1 transition-colors"
              >
                Academics
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'academics' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {openDropdown === 'academics' && (
                <div className="absolute left-0 top-full mt-2 w-60 bg-white border border-[#E4DFD4] rounded-md shadow-lg py-1.5 z-50">
                  <Link to="/academics" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0] hover:text-[#14332B]">
                    Curriculum &amp; Wings
                  </Link>
                  <Link to="/admissions" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0] hover:text-[#14332B]">
                    Admissions &amp; Status
                  </Link>
                  <Link to="/downloads" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0] hover:text-[#14332B]">
                    Downloads &amp; Prospectus
                  </Link>
                  <Link to="/mandatory-disclosure" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0] hover:text-[#14332B]">
                    Mandatory Public Disclosure
                  </Link>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'campus'}
                onClick={() => setOpenDropdown(openDropdown === 'campus' ? null : 'campus')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#14221E]/80 hover:text-[#14332B] whitespace-nowrap shrink-0 py-1 transition-colors"
              >
                Campus
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'campus' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {openDropdown === 'campus' && (
                <div className="absolute left-0 top-full mt-2 w-64 bg-white border border-[#E4DFD4] rounded-md shadow-lg py-1.5 z-50 max-h-[75vh] overflow-y-auto">
                  <Link
                    to="/facilities"
                    className="block px-4 py-2 text-sm font-semibold text-[#14332B] hover:bg-[#F7F5F0] border-b border-[#E4DFD4]"
                  >
                    All Campus Facilities
                  </Link>
                  {FACILITIES.map((f) => (
                    <Link
                      key={f.slug}
                      to={`/facilities/${f.slug}`}
                      className="block px-4 py-1.5 text-sm text-[#14221E] hover:bg-[#F7F5F0] hover:text-[#14332B]"
                    >
                      {f.shortTitle}
                    </Link>
                  ))}
                  <div className="border-t border-[#E4DFD4] mt-1 pt-1">
                    <Link to="/student-life" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                      Student Life &amp; Clubs
                    </Link>
                    <Link to="/gallery" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                      Campus Gallery
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'community'}
                onClick={() => setOpenDropdown(openDropdown === 'community' ? null : 'community')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#14221E]/80 hover:text-[#14332B] whitespace-nowrap shrink-0 py-1 transition-colors"
              >
                Updates
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'community' ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {openDropdown === 'community' && (
                <div className="absolute left-0 top-full mt-2 w-56 bg-white border border-[#E4DFD4] rounded-md shadow-lg py-1.5 z-50">
                  <Link to="/notices" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                    Notices &amp; Circulars
                  </Link>
                  <Link to="/events" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                    Events Calendar
                  </Link>
                  <Link to="/news" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                    News &amp; Achievements
                  </Link>
                  <Link to="/careers" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                    Careers
                  </Link>
                  <Link to="/faqs" className="block px-4 py-2 text-sm text-[#14221E] hover:bg-[#F7F5F0]">
                    FAQs
                  </Link>
                </div>
              )}
            </div>

            <NavLink to="/contact" className={linkClass}>
              Contact
            </NavLink>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/portal/login"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide text-white bg-[#14332B] hover:bg-[#0C211C] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Portal Login
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden w-11 h-11 rounded-md border border-[#E4DFD4] text-[#14332B] flex items-center justify-center hover:bg-white transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden bg-white border-t border-[#E4DFD4] max-h-[calc(100vh-4.5rem)] overflow-y-auto px-4 py-4 space-y-1"
          >
            {[
              { to: '/', label: 'Home' },
              { to: '/about', label: 'About Us' },
              { to: '/academics', label: 'Academics' },
              { to: '/admissions', label: 'Admissions & Status' },
              { to: '/facilities', label: 'Campus Facilities' },
              { to: '/student-life', label: 'Student Life' },
              { to: '/gallery', label: 'Photo Gallery' },
              { to: '/notices', label: 'Notices & Announcements' },
              { to: '/events', label: 'Events Calendar' },
              { to: '/news', label: 'News & Updates' },
              { to: '/downloads', label: 'Downloads' },
              { to: '/mandatory-disclosure', label: 'Mandatory Public Disclosure' },
              { to: '/careers', label: 'Careers' },
              { to: '/faqs', label: 'FAQs' },
              { to: '/contact', label: 'Contact Us' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                    isActive ? 'bg-[#14332B]/10 text-[#14332B]' : 'text-[#14221E] hover:bg-[#F7F5F0]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-3 border-t border-[#E4DFD4] grid grid-cols-2 gap-2.5">
              <Link
                to="/admissions"
                className="flex items-center justify-center py-3 px-3 rounded-md border border-[#E4DFD4] text-xs font-semibold text-[#14332B]"
              >
                Admissions
              </Link>
              <Link
                to="/portal/login"
                className="flex items-center justify-center py-3 px-3 rounded-md bg-[#14332B] text-white text-xs font-semibold"
              >
                Portal Login
              </Link>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
