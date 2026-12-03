import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { FaqItem, useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';

const CATEGORIES: ('All' | FaqItem['category'])[] = ['All', 'Admissions', 'Academics', 'Facilities & Transport', 'Portals & Fees'];

export default function FaqsPage() {
  const { faqs, schoolProfile } = useSiteData();
  const [filter, setFilter] = useState<'All' | FaqItem['category']>('All');
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id || null);

  usePageMeta({
    title: `Frequently Asked Questions | ${schoolProfile.name}`,
    description: `Answers to common family questions about admissions, academics, ERP portals, fees, and campus facilities at ${schoolProfile.name}.`,
  });

  const filtered = filter === 'All' ? faqs : faqs.filter((f) => f.category === filter);

  return (
    <div>
      <PageHero
        kicker="Parent Guide"
        title="Frequently Asked Questions"
        description="Helpful answers on admissions enquiries, grade pathways, campus facilities, and our four-portal school ERP."
        breadcrumbs={[{ label: 'FAQs' }]}
      />

      <section className="py-14 lg:py-20 bg-[#F7F5F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap gap-2 pb-4 border-b border-[#E4DFD4]">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-4 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  filter === cat
                    ? 'bg-[#14332B] text-white border-[#14332B]'
                    : 'bg-white text-[#14221E] border-[#E4DFD4]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filtered.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="bg-white border border-[#E4DFD4] rounded-md overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F7F5F0]/50 transition-colors"
                  >
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#B8862D] mb-1">
                        {item.category}
                      </span>
                      <span className="font-serif text-lg font-semibold text-[#14332B]">{item.question}</span>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#14332B] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-2 text-sm text-[#4A5A54] leading-relaxed border-t border-[#E4DFD4]">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-[#14332B] text-white rounded-md p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl font-semibold">Have another question for our office?</h2>
              <p className="mt-1 text-sm text-slate-200">Reach out directly or visit the Admissions Enquiry desk.</p>
            </div>
            <Link
              to="/contact"
              className="px-5 py-2.5 bg-[#B8862D] hover:bg-[#9E7022] text-white text-xs font-semibold rounded-md whitespace-nowrap"
            >
              Contact School Office →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
