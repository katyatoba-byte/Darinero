import React, { useEffect, useState } from 'react';
import { track } from '../analytics';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs';
import CoverImage from '../components/CoverImage';
import { RichText, SimpleTable } from '../components/RichText';
import { useContent } from '../content';
import { formatDate } from './Resources';
import BudgetCalculator from '../components/BudgetCalculator';

const ResourceDetail = () => {
  const { id } = useParams();
  const { resources, products, themePages, caseStudies } = useContent();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const r = (resources || []).find(x => x.id === id && !x.hidden);
  useEffect(() => { if (r) track('view_resource', { resource_id: r.id, resource_title: r.title }); }, [r?.id]);
  if (!r) return (
    <main className="pt-32 pb-24 min-h-screen flex items-center justify-center text-center">
      <div><h1 className="text-4xl mb-8">Статията не е намерена</h1><Link to="/resursi" className="text-copper font-bold uppercase tracking-widest">Към идеи и съвети</Link></div>
    </main>
  );
  const pick = <T extends { id: string }>(ids: string[] | undefined, list: T[]) => (ids || []).map(i => list.find(x => x.id === i.trim())).filter(Boolean) as T[];
  const relProducts = pick(r.relatedProducts, products);
  const relThemes = pick(r.relatedThemes, themePages.filter(t => !t.hidden));
  const relCases = pick(r.relatedCaseStudies, caseStudies);
  const faqs = (r.faqs || []).filter(f => f.question && f.answer);
  const others = (resources || []).filter(x => x.id !== r.id && !x.hidden).slice(0, 4);

  return (
    <main className="pt-32">
      <article>
        <header className="section-padding bg-offwhite">
          <div className="max-w-3xl mx-auto">
            <Breadcrumbs items={[{ label: 'Идеи и съвети', to: '/resursi' }, { label: r.title }]} />
            <h1 className="text-4xl md:text-5xl mb-6">{r.title}</h1>
            <p className="text-sm text-navy/60 mb-10">{r.author || 'Екипът на DARINERO'} · Обновено: <time dateTime={r.updated}>{formatDate(r.updated)}</time></p>
            {r.answer && (
              <div className="bg-white border-l-4 border-copper p-6 md:p-8">
                <span className="text-copper uppercase tracking-[0.2em] text-xs font-bold block mb-3">Кратък отговор</span>
                <p className="text-lg text-navy leading-relaxed">{r.answer}</p>
              </div>
            )}
          </div>
        </header>

        {r.image && (
          <div className="max-w-4xl mx-auto px-6 -mt-6 mb-6">
            <div className="aspect-[16/9] overflow-hidden"><CoverImage src={r.image} alt={r.title} /></div>
          </div>
        )}

        <div className="section-padding bg-white">
          <div className="max-w-3xl mx-auto text-lg text-charcoal font-light leading-relaxed">
            {(r.sections || []).map((s, i) => (
              <section key={i} className="mb-12">
                {s.heading && <h2 className="text-3xl font-serif text-navy mb-6">{s.heading}</h2>}
                <RichText text={s.text} />
                <SimpleTable rows={s.table} />
              </section>
            ))}
          </div>
        </div>
      </article>

      {(relThemes.length > 0 || relProducts.length > 0 || relCases.length > 0) && (
        <section className="section-padding bg-offwhite">
          <div className="max-w-7xl mx-auto">
            <h2 className="text-3xl md:text-4xl mb-10">Свързани предложения и проекти</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {relThemes.map(t => (
                <Link key={t.id} to={'/' + t.id} className="bg-white p-6 border border-navy/5 hover:border-copper transition-colors">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-copper">Подаръци</span>
                  <p className="text-xl font-serif text-navy mt-2">{t.name}</p>
                </Link>
              ))}
              {relProducts.map(p => (
                <Link key={p.id} to={'/product/' + p.id} className="bg-white p-6 border border-navy/5 hover:border-copper transition-colors">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-copper">Продукт</span>
                  <p className="text-xl font-serif text-navy mt-2">{p.title}</p>
                  {p.budget && <p className="text-charcoal font-light mt-1">Бюджет: {p.budget}</p>}
                </Link>
              ))}
              {relCases.map(c => (
                <Link key={c.id} to={'/case-study/' + c.id} className="bg-white p-6 border border-navy/5 hover:border-copper transition-colors">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-copper">Реализиран проект</span>
                  <p className="text-xl font-serif text-navy mt-2">{c.title}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {r.showCalculator && (
        <section className="section-padding bg-white">
          <div className="max-w-3xl mx-auto"><BudgetCalculator /></div>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="section-padding bg-white">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl md:text-4xl mb-10">Често задавани въпроси</h2>
            <div className="divide-y divide-navy/10 border-y border-navy/10">
              {faqs.map((f, i) => (
                <div key={f.question}>
                  <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex justify-between items-center gap-6 py-6 text-left" aria-expanded={openFaq === i}>
                    <span className="text-lg font-serif text-navy">{f.question}</span>
                    <ChevronDown size={20} className={`shrink-0 text-copper transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === i && <p className="pb-6 text-charcoal font-light leading-relaxed">{f.answer}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section-padding bg-navy text-white">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <h2 className="text-3xl md:text-4xl">Искате конкретна оферта?</h2>
          <Link to="/contact" className="btn-premium bg-copper text-white hover:bg-white hover:text-navy whitespace-nowrap">Поискайте оферта</Link>
        </div>
      </section>

      {others.length > 0 && (
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-6 md:px-12 flex flex-wrap gap-x-8 gap-y-3 items-center">
            <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold">Още идеи и съвети</span>
            {others.map(o => <Link key={o.id} to={'/resursi/' + o.id} className="text-navy hover:text-copper">{o.title}</Link>)}
          </div>
        </section>
      )}
    </main>
  );
};

export default ResourceDetail;
