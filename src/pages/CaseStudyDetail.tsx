import React, { useEffect, useState } from 'react';
import { track } from '../analytics';
import { useParams, Link } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs';
import { motion } from 'motion/react';

import { useContent } from '../content';
import CoverImage from '../components/CoverImage';
import { ChevronDown } from 'lucide-react';
import { OfferModal, useOfferModal } from '../components/LeadForms';

// [label](/path) in admin text becomes a link to another page of the site.
const inline = (text: string): React.ReactNode[] =>
  text.split(/(\[[^\]\[]+\]\(\/(?!\/)[A-Za-z0-9/_-]*\))/).map((part, i) => {
    const m = part.match(/^\[([^\]\[]+)\]\((\/[^)]*)\)$/);
    return m ? <Link key={i} to={m[2]} className="text-navy font-normal underline decoration-copper underline-offset-4 hover:text-copper transition-colors">{m[1]}</Link> : part;
  });

const FormattedText = ({ text }: { text: string }) => {
  return (
    <div className="space-y-4">
      {text.split('\n').map((line, i) => {
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith('•')) {
          const content = trimmedLine.substring(1).trim();
          const [label, ...rest] = content.split(':');
          return (
            <div key={i} className="flex gap-4 pl-4">
              <span className="text-copper mt-1.5 text-sm">●</span>
              <p className="text-charcoal font-light leading-relaxed text-lg flex-1">
                {rest.length > 0 ? (
                  <>
                    <strong className="font-bold text-navy">{label}:</strong>
                    {inline(rest.join(':'))}
                  </>
                ) : (
                  inline(content)
                )}
              </p>
            </div>
          );
        }
        if (trimmedLine.startsWith('## ')) return <h3 key={i} className="text-2xl font-serif text-navy pt-6">{trimmedLine.slice(3)}</h3>;
        if (trimmedLine === '') return <div key={i} className="h-2" />;
        return (
          <p key={i} className="text-charcoal font-light leading-relaxed text-lg">
            {inline(line)}
          </p>
        );
      })}
    </div>
  );
};

export default function CaseStudyDetail() {
  const { id } = useParams();
  const { caseStudies } = useContent();
  const offer = useOfferModal();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const CASE_STUDIES: Record<string, any> = Object.fromEntries(caseStudies.map(cs => [cs.id, cs]));
  const cs = id ? CASE_STUDIES[id] : null;
  useEffect(() => { if (cs) track('view_case_study', { case_study_id: cs.id, case_study_title: cs.title }); }, [cs?.id]);

  const facts: [string, string][] = cs ? ([
    ['Клиент', cs.client], ['Индустрия', cs.industry], ['Повод', cs.occasion], ['Обем', cs.quantity],
  ].filter(([, v]) => v) as [string, string][]) : [];

  if (!cs) {
    return (
      <div className="pt-32 pb-24 bg-white min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl mb-8">Case Study не е намерен</h1>
          <Link to="/case-studies" className="text-copper font-bold uppercase tracking-widest">
            Обратно към всички Case Studies
          </Link>
        </div>
      </div>
    );
  }

  const events = (cs.events || []).filter((x: string) => x.trim());
  const faqs = (cs.faqs || []).filter((f: any) => f.question && f.answer);
  const openOffer = (position: string) => {
    track('case_study_cta_click', { case_study_id: cs.id, cta_position: position });
    offer.open({ source: `Case study: ${cs.title}`, message: `Искаме подобно решение като в проекта „${cs.title}“.` });
  };

  return (
    <div className="pt-32 pb-24 bg-white min-h-screen">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-16"
        >
          <Breadcrumbs className="!mb-0" items={[{ label: 'Case Studies', to: '/case-studies' }, { label: cs.title }]} />
          <h1 className={`${cs.ctaTop ? 'text-4xl md:text-6xl' : 'text-5xl md:text-7xl'} mt-8 mb-4`}>{cs.title}</h1>
          {cs.subtitle && <p className="text-xl text-copper font-serif italic mb-12">{cs.subtitle}</p>}
          {cs.ctaTop && <button type="button" onClick={() => openOffer('top')} className="btn-premium mb-12">{cs.ctaTop}</button>}
          {facts.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-12 gap-y-6 border-y border-gray-100 py-8">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] uppercase tracking-widest font-bold text-navy/40 mb-1">{label}</dt>
                  <dd className="text-navy">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </motion.div>

        {cs.image && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="aspect-[4/3] md:aspect-[16/9] overflow-hidden mb-24 border border-gray-100"
          >
            <img src={cs.image} alt={cs.imageAlt || cs.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-24 mb-24">
          <div className="lg:col-span-2 space-y-16">
            <section>
              <h2 className="text-3xl mb-8 border-b border-gray-100 pb-4">{cs.summaryTitle || '1. Резюме (Executive Summary)'}</h2>
              <FormattedText text={cs.summary || ''} />
            </section>
            <section>
              <h2 className="text-3xl mb-8 border-b border-gray-100 pb-4">{cs.challengeTitle || '2. Предизвикателството (The Challenge)'}</h2>
              <FormattedText text={cs.challenge || ''} />
            </section>
            <section>
              <h2 className="text-3xl mb-8 border-b border-gray-100 pb-4">{cs.solutionTitle || '3. Нашето решение (The End-to-End Solution)'}</h2>
              <FormattedText text={cs.solution || ''} />
              {cs.ctaMiddle && <button type="button" onClick={() => openOffer('middle')} className="btn-premium mt-10">{cs.ctaMiddle}</button>}
            </section>
          </div>

          <aside className="bg-navy p-12 text-white h-fit sticky top-32">
            <h2 className="text-2xl text-copper mb-8 font-serif italic">{cs.resultsTitle || '4. Резултати и Въздействие (Results & Impact)'}</h2>
            <div className="space-y-8">
              {(cs.results || []).map((result: string, idx: number) => (
                <div key={idx} className="border-l-2 border-copper pl-6">
                  <p className="text-white/80 font-light leading-relaxed">{result}</p>
                </div>
              ))}
            </div>
            {cs.services?.length > 0 && (
              <div className="mt-12 pt-12 border-t border-white/10">
                <h3 className="text-xs uppercase tracking-widest text-white/40 mb-4">Какво направихме</h3>
                <ul className="space-y-2 text-white/80 font-light">
                  {cs.services.map((s: string) => <li key={s}>— {s}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-12 pt-12 border-t border-white/10">
              <p className="text-xs uppercase tracking-widest text-white/40 mb-6">Искате подобен резултат?</p>
              {cs.ctaBottom
                ? <button type="button" onClick={() => openOffer('sidebar')} className="btn-premium w-full">Запитване</button>
                : <Link to="/contact" className="btn-premium w-full text-center block">Запитване</Link>}
            </div>
          </aside>
        </div>

        {events.length > 0 && (
          <section className="mb-24">
            <h2 className="text-3xl mb-8 border-b border-gray-100 pb-4">{cs.eventsTitle || 'За какви поводи е подходящо'}</h2>
            <ul className="flex flex-wrap gap-3 mb-8">
              {events.map((x: string) => <li key={x} className="bg-offwhite px-5 py-3 text-navy">{inline(x)}</li>)}
            </ul>
            {cs.eventsNote && <FormattedText text={cs.eventsNote} />}
          </section>
        )}

        {cs.testimonial?.text && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-24 border-y border-gray-100 py-16"
          >
            <div className="max-w-3xl mx-auto px-6 text-center">
              <div className="flex justify-center mb-8">
                <div className="w-12 h-px bg-copper/30" />
              </div>
              <p className="text-xl md:text-2xl font-light italic text-navy leading-relaxed mb-8">
                "{cs.testimonial.text}"
              </p>
              <div className="inline-flex flex-col items-center">
                <p className="font-bold text-navy uppercase tracking-[0.2em] text-xs mb-1">
                  {cs.testimonial.author}
                </p>
                <p className="text-copper text-[10px] uppercase tracking-[0.3em]">
                  {cs.testimonial.company}
                </p>
              </div>
            </div>
          </motion.section>
        )}

        {(cs.feedbackImages?.length || cs.feedbackText) && (
          <section className="mb-24" aria-labelledby="feedback-title">
            <h2 id="feedback-title" className="text-3xl mb-4 border-b border-gray-100 pb-4">Обратна връзка от клиента</h2>
            <p className="text-charcoal/70 font-light mb-10">Писмото, което получихме след проекта. Имената и данните на клиента са скрити, за да пазим поверителността му.</p>
            <div className={`grid gap-8 ${(cs.feedbackImages?.length || 0) > 1 ? 'md:grid-cols-2' : 'max-w-3xl'}`}>
              {(cs.feedbackImages || []).map((img: string, idx: number) => (
                <figure key={idx} className="bg-white border border-gray-100 shadow-lg p-3">
                  <img src={img} alt={cs.feedbackText ? `Обратна връзка от клиента: ${cs.feedbackText}` : 'Обратна връзка от клиента'} loading="lazy" className="w-full h-auto" />
                </figure>
              ))}
            </div>
            {cs.feedbackText && !cs.feedbackImages?.length && (
              <blockquote className="max-w-3xl text-lg font-light italic text-navy whitespace-pre-line">{cs.feedbackText}</blockquote>
            )}
          </section>
        )}

        {cs.gallery?.length > 0 && (
          <section className="mb-24">
            <h2 className="text-3xl mb-12 border-b border-gray-100 pb-4">Продукти и Детайли</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {cs.gallery.map((img: string, idx: number) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.1 }}
                  className="aspect-[3/4] overflow-hidden border border-gray-100"
                >
                  <img
                    src={img}
                    alt={cs.galleryAlts?.[idx] || `${cs.title} – снимка ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {faqs.length > 0 && (
          <section className="mb-24 max-w-3xl">
            <h2 className="text-3xl mb-8">Често задавани въпроси</h2>
            <div className="divide-y divide-navy/10 border-y border-navy/10">
              {faqs.map((f: any, i: number) => (
                <div key={f.question}>
                  <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex justify-between items-center gap-6 py-6 text-left" aria-expanded={openFaq === i}>
                    <span className="text-lg font-serif text-navy">{f.question}</span>
                    <ChevronDown size={20} className={`shrink-0 text-copper transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === i && <div className="pb-6"><FormattedText text={f.answer} /></div>}
                </div>
              ))}
            </div>
          </section>
        )}

        {cs.ctaBottomTitle && (
          <section className="mb-24 bg-navy text-white p-10 md:p-16 text-center">
            <h2 className="text-3xl md:text-5xl font-serif mb-6 !text-white">{cs.ctaBottomTitle}</h2>
            {cs.ctaBottomText && <p className="text-white/80 font-light text-lg leading-relaxed max-w-2xl mx-auto mb-10">{cs.ctaBottomText}</p>}
            <button type="button" onClick={() => openOffer('bottom')} className="btn-premium">{cs.ctaBottom || 'Запитване'}</button>
          </section>
        )}

        <section className="pt-24 border-t border-gray-100">
          <h2 className="text-3xl mb-12">Още Case Studies</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {Object.entries(CASE_STUDIES)
              .filter(([key]) => key !== id)
              .slice(0, 3)
              .map(([key, study]: [string, any]) => (
                <Link key={key} to={`/case-study/${key}`} className="group block">
                  <div className="aspect-video overflow-hidden mb-6">
                    <CoverImage src={study.cardImage || study.image} alt={study.title} label={study.client} className="group-hover:scale-110 transition-transform duration-700" />
                  </div>
                  <h3 className="text-xl font-serif text-navy group-hover:text-copper transition-colors line-clamp-2">
                    {study.title}
                  </h3>
                </Link>
              ))}
          </div>
        </section>
      </div>
      <OfferModal ctl={offer} />
    </div>
  );
}
