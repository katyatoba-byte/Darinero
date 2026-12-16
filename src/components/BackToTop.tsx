import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/** Round arrow at the bottom right; appears after the first screen has been scrolled past. */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!visible) return null;
  const toTop = () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  };
  return (
    <button type="button" onClick={toTop} aria-label="Нагоре към началото на страницата" title="Нагоре" className="fixed bottom-5 right-5 md:bottom-8 md:right-8 z-40 w-12 h-12 rounded-full bg-copper text-navy border border-white/60 shadow-lg flex items-center justify-center hover:bg-navy hover:text-white transition-colors">
      <ArrowUp size={22} aria-hidden="true" />
    </button>
  );
}
