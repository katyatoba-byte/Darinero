import React from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content';
import CoverImage from './CoverImage';

// "Вижте реализиран наш проект" – case studies picked in the admin for a category or theme page.
export default function RelatedCases({ ids }: { ids?: string[] }) {
  const { caseStudies } = useContent();
  const cases = (ids || []).map(id => caseStudies.find(c => c.id === id.trim())).filter(Boolean) as typeof caseStudies;
  if (!cases.length) return null;
  return (
    <section className="section-padding bg-white">
      <div className="max-w-7xl mx-auto">
        <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold mb-4 block">Реализирани проекти</span>
        <h2 className="text-4xl md:text-5xl mb-12">Вижте реализиран наш проект</h2>
        <div className="space-y-8">
          {cases.map(cs => (
            <Link key={cs.id} to={`/case-study/${cs.id}`} className="group grid grid-cols-1 md:grid-cols-2 bg-offwhite">
              <div className="aspect-[4/3] overflow-hidden">
                <CoverImage src={cs.cardImage || cs.image} alt={cs.imageAlt || cs.title} label={cs.client} className="transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="p-8 md:p-12 flex flex-col justify-center">
                <h3 className="text-2xl md:text-3xl font-serif text-navy mb-4 group-hover:text-copper transition-colors">{cs.title}</h3>
                {cs.shortSummary && <p className="text-charcoal font-light leading-relaxed">{cs.shortSummary}</p>}
                <span className="inline-block mt-6 text-copper font-bold uppercase text-xs tracking-widest">Вижте проекта →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
