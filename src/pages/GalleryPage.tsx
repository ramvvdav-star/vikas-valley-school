import { useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { PageHero } from '../components/PageHero';
import { ResilientImage } from '../components/ResilientImage';
import { Lightbox } from '../components/Lightbox';

export function GalleryPage() {
  const { schoolProfile, gallery } = useSiteData();
  const [filter, setFilter] = useState('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  usePageMeta({
    title: 'Photo Gallery',
    description: `Campus photographs, classrooms, laboratories, library, sports, and student activities at ${schoolProfile.name}.`,
    path: '/gallery',
  });

  const categories = ['All', ...Array.from(new Set(gallery.map((g) => g.category)))];
  const visible = filter === 'All' ? gallery : gallery.filter((g) => g.category === filter);

  return (
    <div>
      <PageHero
        kicker="Visual Archive"
        title="Campus &amp; Activity Gallery"
        description="Explore daylit classrooms, laboratory discovery, library reading halls, sports grounds, and annual campus moments."
        breadcrumbs={[{ label: 'Gallery' }]}
      />

      <section className="py-14 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === cat
                    ? 'bg-[#14332B] text-white'
                    : 'bg-white text-[#4A5A54] border border-[#E4DFD4] hover:text-[#14332B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="bg-white p-10 rounded-lg border border-[#E4DFD4] text-center text-sm text-[#4A5A54]">
              No photographs in this category yet. Administrators can add gallery entries via the Website CMS.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visible.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="text-left group bg-white rounded-lg border border-[#E4DFD4] overflow-hidden hover:border-[#1D5C48] transition-colors"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#EBE7DD]">
                    <ResilientImage
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <p className="text-xs font-medium text-[#1D5C48]">{photo.category}</p>
                    <p className="text-sm font-medium text-[#14332B]">{photo.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <Lightbox
        photos={visible}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onNavigate={(next) => setActiveIndex(next)}
      />
    </div>
  );
}
