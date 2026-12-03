import { PageHero } from '../components/PageHero';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function PrivacyPolicyPage() {
  const { schoolProfile } = useSiteData();

  usePageMeta({
    title: `Privacy & Data Protection Policy | ${schoolProfile.name}`,
    description: `Student, parent, faculty, and public visitor data governance policy at ${schoolProfile.name}.`,
  });

  return (
    <div>
      <PageHero
        kicker="Data Governance"
        title="Privacy &amp; Portal Data Policy"
        description={`How ${schoolProfile.name} protects student academic records, admission enquiries, and portal account information.`}
        breadcrumbs={[{ label: 'Privacy Policy' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-10 space-y-6 text-sm text-[#14221E] leading-relaxed">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#14332B]">1. Purpose &amp; Scope</h2>
              <p className="mt-2 text-[#4A5A54]">
                {schoolProfile.name} collects enquiry details, student enrollment information, attendance logs, assessment records, and communication logs strictly for educational administration, statutory compliance, student safety, and parent-school coordination.
              </p>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#14332B]">2. Role-Based Access Control</h2>
              <p className="mt-2 text-[#4A5A54]">
                Our four-portal ERP enforces strict server-side authorization. Students view only their own academic, timetable, attendance, and fee records. Parents view only children explicitly linked to their account by School Administration. Teachers access only classes and subjects assigned to them.
              </p>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#14332B]">3. Public Website Forms</h2>
              <p className="mt-2 text-[#4A5A54]">
                Information submitted via the Admission Enquiry, Contact Us, or Careers application forms is used solely by authorised school admissions, office, or HR staff to respond to your request.
              </p>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#14332B]">4. Corrections &amp; Enquiries</h2>
              <p className="mt-2 text-[#4A5A54]">
                For record corrections or privacy questions, contact the School Administration Office at{' '}
                <span className="font-medium text-[#14332B]">{schoolProfile.primaryEmail}</span>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
