import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryItem } from '../context/SiteDataContext';

interface LightboxProps {
  photos: GalleryItem[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function Lightbox({ photos, activeIndex, onClose, onNavigate }: LightboxProps) {
  useEffect(() => {
    if (activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onNavigate((activeIndex + 1) % photos.length);
      if (e.key === 'ArrowLeft') onNavigate((activeIndex - 1 + photos.length) % photos.length);
    };
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, onClose, onNavigate, photos.length]);

  if (activeIndex === null || !photos[activeIndex]) return null;
  const photo = photos[activeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Gallery photo: ${photo.caption}`}
      className="fixed inset-0 z-50 bg-[#0C211C]/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
      onClick={onClose}
    >
      <div className="flex items-center justify-between text-white max-w-6xl w-full mx-auto">
        <div className="text-xs sm:text-sm text-slate-300 tabular-nums">
          <span>{photo.category}</span>
          <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
          <span>
            {activeIndex + 1} / {photos.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="w-11 h-11 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 flex items-center justify-center max-w-6xl w-full mx-auto my-4 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onNavigate((activeIndex - 1 + photos.length) % photos.length)}
          aria-label="Previous photo"
          className="hidden sm:flex w-11 h-11 rounded-md bg-white/10 hover:bg-white/20 text-white items-center justify-center mr-4 shrink-0 transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <figure className="max-h-full flex flex-col items-center justify-center">
          <img
            src={photo.src}
            alt={photo.alt}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] w-auto max-w-full object-contain rounded-sm shadow-2xl bg-black/20"
          />
          <figcaption className="mt-4 text-center text-sm sm:text-base text-slate-100 max-w-2xl">
            {photo.caption}
          </figcaption>
        </figure>

        <button
          type="button"
          onClick={() => onNavigate((activeIndex + 1) % photos.length)}
          aria-label="Next photo"
          className="hidden sm:flex w-11 h-11 rounded-md bg-white/10 hover:bg-white/20 text-white items-center justify-center ml-4 shrink-0 transition-colors"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      <div
        className="flex sm:hidden items-center justify-center gap-4 pb-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onNavigate((activeIndex - 1 + photos.length) % photos.length)}
          className="px-4 py-2.5 rounded-md bg-white/15 text-white text-sm font-medium"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => onNavigate((activeIndex + 1) % photos.length)}
          className="px-4 py-2.5 rounded-md bg-white/15 text-white text-sm font-medium"
        >
          Next
        </button>
      </div>
    </div>
  );
}
