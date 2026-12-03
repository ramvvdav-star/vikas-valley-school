import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { ContactForm } from '../components/EnquiryForms';
import { PageHero } from '../components/PageHero';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function ContactPage() {
  const { schoolProfile } = useSiteData();

  usePageMeta({
    title: `Contact Us | ${schoolProfile.name}`,
    description: `Reach the ${schoolProfile.name} School Office, Admissions Desk, or Campus Reception.`,
  });

  return (
    <div>
      <PageHero
        kicker="School Office & Campus"
        title={`Contact ${schoolProfile.shortName}`}
        description="Connect with our Reception Desk, Admissions Office, or Academic Administration for campus visits, admissions enquiries, or parent support."
        breadcrumbs={[{ label: 'Contact Us' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-8 space-y-6">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Campus Directory</h2>
              <p className="text-xs text-[#4A5A54]">
                Official campus contact fields displayed below are managed directly from the Admin CMS so placeholders can be updated anytime.
              </p>

              <dl className="space-y-5 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#B8862D] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">Campus Address</dt>
                    <dd className="mt-1 text-[#14221E] leading-relaxed">{schoolProfile.campusAddress}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#B8862D] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">Phone Desks</dt>
                    <dd className="mt-1 text-[#14221E] tabular-nums">
                      <div>Reception: {schoolProfile.primaryPhone}</div>
                      <div className="mt-0.5">Admissions: {schoolProfile.admissionsPhone}</div>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#B8862D] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">Official Email</dt>
                    <dd className="mt-1 text-[#14221E] space-y-1">
                      <div>
                        <a href={`mailto:${schoolProfile.primaryEmail}`} className="text-[#1D5C48] hover:underline">
                          {schoolProfile.primaryEmail}
                        </a>
                      </div>
                      <div>
                        <a href={`mailto:${schoolProfile.admissionsEmail}`} className="text-[#1D5C48] hover:underline">
                          {schoolProfile.admissionsEmail}
                        </a>
                      </div>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#B8862D] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">Visiting Hours</dt>
                    <dd className="mt-1 text-[#14221E]">{schoolProfile.officeHours}</dd>
                  </div>
                </div>
              </dl>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-10">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Write to the School Office</h2>
              <p className="mt-2 mb-6 text-sm text-[#4A5A54]">
                Every submission receives a reference ID and is routed directly to the Administration Portal.
              </p>
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
