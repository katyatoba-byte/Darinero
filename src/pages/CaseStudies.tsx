import React from 'react';
import { motion } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getIndustries, slugify } from '../industries';

import { useContent } from '../content';
import CoverImage from '../components/CoverImage';

export default function CaseStudies() {
  const { caseStudies } = useContent();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const industries = getIndustries(caseStudies);
  const active = industries.find(i => i.slug === params.get('industriya')) || null;
  const visible = active ? caseStudies.filter(cs => slugify(cs.industry || '') === active.slug) : caseStudies;
  const CASE_STUDIES = visible.map(cs => ({ id: cs.id, title: cs.title, summary: cs.shortSummary || '', image: cs.cardImage || cs.image || '', client: cs.client || '' }));
  return (
    <div className="pt-28 md:pt-32 pb-24 bg-offwhite min-h-screen">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mb-10 md:mb-24"
        >
          <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold mb-6 block">Портфолио</span>
          <h1 className="text-4xl md:text-7xl mb-6 md:mb-8">Реализирани проекти за корпоративни подаръци</h1>
          <p className="text-lg md:text-xl text-charcoal font-light leading-relaxed">
            Реални истории за мащабни проекти, кратки срокове и безкомпромисно качество.
          </p>
        </motion.div>

        {industries.length > 0 && (
          <nav aria-label="Филтър по индустрия" className="mb-10 md:mb-12 md:-mt-12">
            {/* Phone: one compact dropdown instead of many buttons */}
            <label className="md:hidden block">
              <span className="block text-xs uppercase tracking-widest font-bold text-navy/60 mb-2">Индустрия</span>
              <select
                className="w-full bg-white border border-gray-200 px-4 py-3 text-base text-navy focus:border-copper outline-none"
                value={active?.slug || ''}
                onChange={e => navigate(e.target.value ? `/case-studies?industriya=${e.target.value}` : '/case-studies')}
              >
                <option value="">Всички индустрии ({caseStudies.length})</option>
                {industries.map(ind => <option key={ind.slug} value={ind.slug}>{ind.name} ({ind.count})</option>)}
              </select>
            </label>
            <p className="hidden md:block text-xs uppercase tracking-widest font-bold text-navy/60 mb-4">Индустрия</p>
            <ul className="hidden md:flex flex-wrap gap-3">
              <li>
                <Link to="/case-studies" aria-current={!active ? 'page' : undefined} className={`inline-block px-4 py-2 text-sm border transition-colors ${!active ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-gray-200 hover:border-copper'}`}>Всички ({caseStudies.length})</Link>
              </li>
              {industries.map(ind => (
                <li key={ind.slug}>
                  <Link to={`/case-studies?industriya=${ind.slug}`} aria-current={active?.slug === ind.slug ? 'page' : undefined} className={`inline-block px-4 py-2 text-sm border transition-colors ${active?.slug === ind.slug ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-gray-200 hover:border-copper'}`}>{ind.name} ({ind.count})</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
          {CASE_STUDIES.map((cs, idx) => (
            <motion.div
              key={cs.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="group bg-white border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition-all"
            >
              <Link to={`/case-study/${cs.id}`} className="block aspect-video overflow-hidden">
                <CoverImage src={cs.image} alt={cs.title} label={cs.client} className="transition-transform duration-1000 group-hover:scale-110" />
              </Link>
              <div className="p-8">
                <Link to={`/case-study/${cs.id}`}>
                  <h2 className="text-2xl font-serif mb-4 text-navy hover:text-copper transition-colors">{cs.title}</h2>
                </Link>
                <p className="text-charcoal font-light mb-8 line-clamp-3">{cs.summary}</p>
                <Link
                  to={`/case-study/${cs.id}`}
                  className="inline-flex items-center gap-2 text-copper font-bold uppercase text-xs tracking-widest hover:gap-4 transition-all"
                >
                  Виж детайли <span className="text-lg">→</span>
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
