import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConsent, setConsent } from '../analytics';
import { useContent } from '../content';

// Shown only when an analytics or advertising ID is set in the admin panel.
// Nothing is loaded or stored for measurement until the visitor chooses.
export default function CookieConsent() {
  const { settings } = useContent();
  const configured = !!((settings.ga4Id || '').trim() || (settings.metaPixelId || '').trim());
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (configured && !getConsent()) setOpen(true);
    const reopen = () => { const c = getConsent(); setAnalytics(c?.analytics ?? true); setMarketing(c?.marketing ?? false); setDetails(true); setOpen(true); };
    window.addEventListener('darinero:cookie-settings', reopen);
    return () => window.removeEventListener('darinero:cookie-settings', reopen);
  }, [configured]);

  if (!open) return null;
  const save = (c: { analytics: boolean; marketing: boolean }) => { setConsent(c); setOpen(false); };
  const btn = 'px-5 py-3 text-xs uppercase tracking-widest font-bold transition-colors';
  return (
    <div role="dialog" aria-labelledby="cookie-title" className="fixed bottom-0 inset-x-0 z-[100] bg-white border-t border-navy/10 shadow-[0_-10px_30px_rgba(0,0,0,0.08)]">
      <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex-1 text-sm text-charcoal leading-relaxed">
          <p id="cookie-title" className="font-bold text-navy mb-1">Бисквитки</p>
          <p>Използваме бисквитки за статистика на посещенията и, ако разрешите, за измерване на рекламите ни. Сайтът работи и без тях. <Link to="/politika-za-biskvitki" className="text-copper underline">Политика за бисквитки</Link></p>
          {details && (
            <div className="mt-4 space-y-2">
              <label className="flex items-center gap-3"><input type="checkbox" checked disabled /> Необходими – винаги включени</label>
              <label className="flex items-center gap-3"><input type="checkbox" className="accent-copper" checked={analytics} onChange={e => setAnalytics(e.target.checked)} /> Статистика (Google Analytics)</label>
              <label className="flex items-center gap-3"><input type="checkbox" className="accent-copper" checked={marketing} onChange={e => setMarketing(e.target.checked)} /> Реклама (Google и Meta)</label>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {details
            ? <button type="button" className={`${btn} bg-navy text-white hover:bg-copper`} onClick={() => save({ analytics, marketing })}>Запази избора</button>
            : <button type="button" className={`${btn} border border-navy/20 text-navy hover:border-copper`} onClick={() => setDetails(true)}>Настройки</button>}
          <button type="button" className={`${btn} bg-navy text-white hover:bg-copper`} onClick={() => save({ analytics: false, marketing: false })}>Само необходимите</button>
          <button type="button" className={`${btn} bg-copper text-white hover:bg-navy`} onClick={() => save({ analytics: true, marketing: true })}>Приемам всички</button>
        </div>
      </div>
    </div>
  );
}
