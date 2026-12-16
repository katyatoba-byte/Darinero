import React from 'react';
import { Link } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs';
import { useContent } from '../content';

export const formatDate = (d?: string) => {
  if (!d) return '';
  const t = new Date(d);
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('bg-BG', { day: 'numeric', month: 'long', year: 'numeric' });
};

const Resources = () => {
  const { resources } = useContent();
  const list = (resources || []).filter(r => r.id && !r.hidden);
  return (
    <main className="pt-32">
      <section className="section-padding bg-offwhite">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-16">
            <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold mb-6 block">Подаръчник</span>
            <Breadcrumbs items={[{ label: 'Идеи и съвети' }]} />
            <h1 className="text-4xl md:text-6xl mb-8">Идеи и съвети за корпоративни подаръци</h1>
            <p className="text-xl text-charcoal font-light leading-relaxed">
              Кратки и конкретни отговори на въпросите, които фирмите ни задават най-често: бюджети, срокове, брандиране, доставка и планиране. Основани на реалните ни поръчки и цени.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {list.map(r => (
              <Link key={r.id} to={'/resursi/' + r.id} className="group bg-white p-8 md:p-10 border border-navy/5 hover:shadow-xl transition-all flex flex-col">
                <h2 className="text-2xl font-serif text-navy mb-4 group-hover:text-copper transition-colors">{r.title}</h2>
                {r.answer && <p className="text-charcoal font-light leading-relaxed mb-6 line-clamp-3">{r.answer}</p>}
                <span className="mt-auto text-xs uppercase tracking-widest text-navy/50">Обновено: {formatDate(r.updated)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default Resources;
