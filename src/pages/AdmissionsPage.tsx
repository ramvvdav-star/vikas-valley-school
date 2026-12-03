import { Link } from 'react-router-dom';
import { CheckCircle2, FileCheck2 } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { AdmissionEnquiryForm, AdmissionStatusLookup } from '../components/EnquiryForms';

export function AdmissionsPage() {
  const { schoolProfile, admissionsConfig, faqs } = useSiteData();

  usePageMeta({
    title: 'Admissions & Enquiry',
    description: `Admission procedure, eligibility, required documents, fee overview, status tracking, and online enquiry for ${schoolProfile.name}.`,
    path: '/admissions',
  });

  const admFaqs = faqs.filter((f) => f.category === 'Admissions').slice(0, 3);

  return (
    <div>
      <PageHero
        kicker={admissionsConfig.sessionLabel}
        title="Admissions Procedure &amp; Enquiry"
        description="Transparent admissions guidance for prospective families—submit an online enquiry, review required documents, and track your Reference ID status anytime."
        breadcrumbs={[{ label: 'Admissions' }]}
      />

      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Guidance Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-lg border border-[#E4DFD4] space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[#14332B]">Admission Guidelines</h2>
              <ol className="space-y-3 text-sm text-[#4A5A54]">
                {admissionsConfig.guidelines.map((g, i) => (
                  <li key={g} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#B8862D] mt-0.5">0{i + 1}.</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-white p-6 rounded-lg border border-[#E4DFD4] space-y-4">
              <div className="flex items-center gap-2 text-[#14332B]">
                <FileCheck2 className="w-5 h-5 text-[#1D5C48]" />
                <h2 className="font-serif text-xl font-semibold">Required Documents</h2>
              </div>
              <ul className="space-y-2.5 text-sm text-[#4A5A54]">
                {admissionsConfig.requiredDocuments.map((doc) => (
                  <li key={doc} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1D5C48] shrink-0 mt-0.5" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Form & Status Tracker */}
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-white p-6 sm:p-8 rounded-lg border border-[#E4DFD4]">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B] mb-2">Online Admission Enquiry Form</h2>
              <p className="text-sm text-[#4A5A54] mb-6">
                Complete the form below to receive an immediate Reference ID and connect with our Admissions Desk.
              </p>
              <AdmissionEnquiryForm />
            </div>

            <div className="bg-white p-6 sm:p-7 rounded-lg border border-[#E4DFD4] space-y-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#14332B]">Track Admission Enquiry Status</h2>
                <p className="text-xs text-[#4A5A54] mt-1">
                  Enter the Reference ID issued upon form submission along with your registered mobile number.
                </p>
              </div>
              <AdmissionStatusLookup />
            </div>
          </div>
        </div>
      </section>

      {/* Eligibility & Fee Overview Tables */}
      <section className="py-14 sm:py-16 bg-white border-y border-[#E4DFD4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Eligibility Criteria</h2>
            <div className="overflow-x-auto border border-[#E4DFD4] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-xs text-[#4A5A54]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Academic Wing</th>
                    <th className="py-3 px-4 font-semibold">Age / Prior Qualification</th>
                    <th className="py-3 px-4 font-semibold">Interaction Basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {admissionsConfig.eligibilityRows.map((row) => (
                    <tr key={row.level}>
                      <td className="py-3 px-4 font-medium text-[#14332B]">{row.level}</td>
                      <td className="py-3 px-4 text-[#4A5A54]">{row.ageNote}</td>
                      <td className="py-3 px-4 text-[#4A5A54]">{row.basis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Fee Schedule Information</h2>
            <div className="overflow-x-auto border border-[#E4DFD4] rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-xs text-[#4A5A54]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Stage</th>
                    <th className="py-3 px-4 font-semibold">Registration</th>
                    <th className="py-3 px-4 font-semibold">Annual Schedule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DFD4]">
                  {admissionsConfig.feeOverviewRows.map((row) => (
                    <tr key={row.level}>
                      <td className="py-3 px-4 font-medium text-[#14332B]">{row.level}</td>
                      <td className="py-3 px-4 text-[#4A5A54]">{row.registrationNote}</td>
                      <td className="py-3 px-4 text-[#4A5A54]">{row.annualTuitionNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {admFaqs.length > 0 && (
        <section className="py-14 bg-[#F7F5F0]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#14332B]">Admission FAQs</h2>
              <Link to="/faqs" className="text-xs font-semibold text-[#1D5C48] hover:underline">
                View All FAQs →
              </Link>
            </div>
            <div className="space-y-3">
              {admFaqs.map((faq) => (
                <div key={faq.id} className="bg-white p-5 rounded-lg border border-[#E4DFD4] space-y-1.5">
                  <h3 className="font-serif text-base font-semibold text-[#14332B]">{faq.question}</h3>
                  <p className="text-sm text-[#4A5A54] leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
