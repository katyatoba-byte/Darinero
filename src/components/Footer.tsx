import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Linkedin, Facebook } from 'lucide-react';
import { useContent } from '../content';
import { submitInquiry } from '../inquiry';

const Footer = () => {
  const { settings, themePages } = useContent();
  const giftLinks = themePages.filter(t => t.id && !t.hidden && t.footer !== false);
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    const res = await submitInquiry({ source: 'Абонамент за бюлетин', name: '', email });
    setState(res.ok ? 'done' : 'error');
    if (res.ok) setEmail('');
  };

  const socials = [
    { url: settings.instagram, Icon: Instagram, label: 'Instagram' },
    { url: settings.linkedin, Icon: Linkedin, label: 'LinkedIn' },
    { url: settings.facebook, Icon: Facebook, label: 'Facebook' },
  ].filter(s => s.url);

  return (
    <footer className="bg-navy text-white pt-24 pb-12 px-6 md:px-12 lg:px-24">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-24">
          <div className="space-y-6">
            <Link to="/" className="text-3xl font-serif font-bold tracking-tighter">
              DARINERO<span className="text-copper">.</span>
            </Link>
            <p className="text-white/60 font-light leading-relaxed max-w-xs">
              Премиум партньор в изготвянето на корпоративни подаръци. Превръщаме жестовете в стратегически активи.
            </p>
            {socials.length > 0 && (
              <div className="flex space-x-4">
                {socials.map(({ url, Icon, label }) => (
                  <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} className="hover:text-copper transition-colors">
                    <Icon size={20} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="font-serif text-xl mb-8">Навигация</h4>
            <ul className="space-y-4 text-white/60 font-light">
              <li><Link to="/categories" className="hover:text-copper transition-colors">Каталог</Link></li>
              <li><Link to="/services" className="hover:text-copper transition-colors">Услуги</Link></li>
              <li><Link to="/case-studies" className="hover:text-copper transition-colors">Проекти</Link></li>
              <li><Link to="/resursi" className="hover:text-copper transition-colors">Идеи и съвети</Link></li>
              <li><Link to="/about" className="hover:text-copper transition-colors">За нас</Link></li>
            </ul>
          </div>

          {giftLinks.length > 0 && (
            <div>
              <h4 className="font-serif text-xl mb-8">Корпоративни подаръци</h4>
              <ul className="space-y-4 text-white/60 font-light">
                <li><Link to="/kutia-za-ofisa" className="hover:text-copper transition-colors">Кутия за офиса</Link></li>
                <li><Link to="/category/christmas-employees" className="hover:text-copper transition-colors">Подаръци за служители</Link></li>
                {giftLinks.map(t => <li key={t.id}><Link to={'/' + t.id} className="hover:text-copper transition-colors">{t.name}</Link></li>)}
                <li><Link to="/category/vip-boxes" className="hover:text-copper transition-colors">VIP подаръци</Link></li>
              </ul>
            </div>
          )}

          <div>
            <h4 className="font-serif text-xl mb-8">Контакт</h4>
            <ul className="space-y-4 text-white/60 font-light">
              <li>{settings.footerLocation}</li>
              <li><a href={`mailto:${settings.email}`} className="hover:text-copper transition-colors">{settings.email}</a></li>
              <li><a href={`tel:${settings.phone.replace(/\s/g, '')}`} className="hover:text-copper transition-colors">{settings.phone}</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-xl mb-8">Бюлетин</h4>
            <p className="text-white/60 font-light mb-6">Получавайте вдъхновение за вашите кампании.</p>
            {state === 'done' ? (
              <p className="text-copper text-sm">Благодарим! Записахме ви.</p>
            ) : (
              <form onSubmit={subscribe} className="flex border-b border-white/20 pb-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Вашият имейл"
                  aria-label="Вашият имейл за бюлетина"
                  autoComplete="email"
                  className="bg-transparent border-none outline-none flex-grow text-sm placeholder:text-white/30"
                />
                <button type="submit" disabled={state === 'sending'} className="text-copper uppercase text-xs font-bold tracking-widest">OK</button>
              </form>
            )}
            {state === 'error' && <p role="alert" className="text-red-300 text-xs mt-2">Възникна грешка, опитайте отново.</p>}
          </div>
        </div>

        <div className="pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center text-xs text-white/60 tracking-widest uppercase">
          <p>© {new Date().getFullYear()} Даринеро ООД. Всички права запазени.</p>
          <div className="mt-4 md:mt-0 flex flex-wrap justify-center gap-6">
            <Link to="/politika-za-poveritelnost" className="hover:text-copper transition-colors">Политика за поверителност</Link>
            <Link to="/politika-za-biskvitki" className="hover:text-copper transition-colors">Политика за бисквитки</Link>
            {(settings.ga4Id || settings.metaPixelId) && (
              <button type="button" onClick={() => window.dispatchEvent(new Event('darinero:cookie-settings'))} className="uppercase tracking-widest hover:text-copper transition-colors">Бисквитки</button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
