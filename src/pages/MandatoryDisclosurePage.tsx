import { AlertCircle, ShieldCheck } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { DISCLOSURE_PLACEHOLDER_DOCS } from '../data/schoolData';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function MandatoryDisclosurePage() {
  const { schoolProfile } = useSiteData();

  usePageMeta({
    title: `Mandatory Public Disclosure | ${schoolProfile.name}`,
    description: `Statutory public disclosure table and editable institutional compliance fields for ${schoolProfile.name}.`,
  });

  const generalInfoRows = [
    { label: 'Name of the School', value: schoolProfile.name },
    { label: 'Board Affiliation', value: schoolProfile.affiliationBoard },
    { label: 'Affiliation Number', value: schoolProfile.affiliationNumber },
    { label: 'School Code', value: schoolProfile.schoolCode },
    { label: 'Complete Campus Address', value: schoolProfile.campusAddress },
    { label: 'Principal Name & Qualification', value: `${schoolProfile.principalName} (${schoolProfile.principalQualification})` },
    { label: 'Managing Trust / Society', value: schoolProfile.managingTrust },
    { label: 'Official Email ID', value: schoolProfile.primaryEmail },
    { label: 'Official Contact Number', value: schoolProfile.primaryPhone },
  ];

  return (
    <div>
      <PageHero
        kicker="Statutory Transparency"
        title="Mandatory Public Disclosure"
        description={`Public governance and statutory compliance framework for ${schoolProfile.name}. Unverified registration values remain clearly marked as editable placeholders until entered by School Administration.`}
        breadcrumbs={[{ label: 'Mandatory Public Disclosure' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="bg-amber-50 border border-amber-200 rounded-md p-4 sm:p-5 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
              <strong className="font-semibold">Administrative Placeholder Notice:</strong> Official statutory filings (affiliation number, school code, managing society deed, and municipal safety certificates) must never be fabricated. Update all official entries via the <span className="font-semibold">Admin Portal → Website CMS</span>.
            </div>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md overflow-hidden">
            <div className="px-6 py-4 bg-[#14332B] text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D8A84E]" />
              <h2 className="font-serif text-lg font-semibold">Section A · General Institutional Information</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">
                    <th className="py-3 px-6 w-16">Sl.</th>
                    <th className="py-3 px-6">Information Field</th>
                    <th className="py-3 px-6">Current Record / Editable Placeholder</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {generalInfoRows.map((row, idx) => (
                    <tr key={row.label}>
                      <td className="py-3.5 px-6 font-mono text-xs text-[#4A5A54] tabular-nums">{idx + 1}</td>
                      <td className="py-3.5 px-6 font-medium text-[#14332B]">{row.label}</td>
                      <td className="py-3.5 px-6 text-[#14221E]">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#E4DFD4] rounded-md overflow-hidden">
            <div className="px-6 py-4 bg-[#14332B] text-white">
              <h2 className="font-serif text-lg font-semibold">Section B &amp; C · Statutory Certificates &amp; Safety Records</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-xs font-semibold uppercase tracking-wider text-[#4A5A54]">
                    <th className="py-3 px-6">Category</th>
                    <th className="py-3 px-6">Document / Certificate Title</th>
                    <th className="py-3 px-6">Upload Status</th>
                    <th className="py-3 px-6">Verification Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {DISCLOSURE_PLACEHOLDER_DOCS.map((doc) => (
                    <tr key={doc.id}>
                      <td className="py-3.5 px-6 text-xs font-semibold text-[#B8862D] whitespace-nowrap">{doc.category}</td>
                      <td className="py-3.5 px-6 font-medium text-[#14332B]">{doc.title}</td>
                      <td className="py-3.5 px-6 text-xs font-mono text-[#4A5A54]">{doc.status}</td>
                      <td className="py-3.5 px-6 text-xs text-[#4A5A54]">{doc.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
