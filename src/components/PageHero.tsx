import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeroProps {
  kicker: string;
  title: string;
  description: string;
  breadcrumbs: BreadcrumbItem[];
}

export function PageHero({ kicker, title, description, breadcrumbs }: PageHeroProps) {
  return (
    <section className="bg-[#14332B] text-white border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            {breadcrumbs.map((crumb, idx) => (
              <li key={crumb.label} className="flex items-center gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-[#D8A84E]" aria-hidden="true" />
                {crumb.to && idx < breadcrumbs.length - 1 ? (
                  <Link to={crumb.to} className="hover:text-white transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-white font-medium" aria-current="page">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <p className="text-xs font-medium tracking-wider text-[#D8A84E] mb-3">{kicker}</p>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white max-w-3xl leading-[1.15]">
          {title}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">{description}</p>
      </div>
    </section>
  );
}
