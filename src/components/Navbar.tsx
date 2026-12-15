import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useContent } from '../content';

const EVENTS_PATH = '/category/event-boxes';
// "Събития" menu. An entry shows only while its page exists and is not hidden in the admin.
const EVENT_LINKS = [
  { name: 'Фирмени годишнини', path: '/podaraci-za-firmena-godishnina' },
  { name: 'Конференции и корпоративни вечери', path: '/podaraci-za-gosti-na-sabitiya' },
  { name: 'Коледни партита', path: '/koledni-podaraci' },
  { name: 'Награждавания', path: '/product/event-award' },
  { name: 'Откриване на нов офис', path: '/product/event-new-office' },
  { name: 'Подаръци за клиенти', path: '/podaraci-za-klienti' },
  { name: 'Подаръци за партньори', path: '/podaraci-za-partnyori' },
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { themePages, products } = useContent();
  const [eventsOpen, setEventsOpen] = useState(false);
  const eventLinks = EVENT_LINKS.filter(({ path }) => path.startsWith('/product/')
    ? products.some(p => p.id === path.slice(9))
    : themePages.some(t => t.id === path.slice(1) && !t.hidden));

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setEventsOpen(false);
  }, [location]);

  const navLinks = [
    { name: 'Начало', path: '/' },
    { name: 'Каталог', path: '/katalozi' },
    { name: 'КОЛЕДНИ ПОДАРЪЦИ', path: '/category/christmas-brands' },
    { name: 'Case Studies', path: '/case-studies' },
    { name: 'Събития', path: EVENTS_PATH },
    { name: 'За нас', path: '/about' },
    { name: 'Контакт', path: '/contact' },
  ];

  return (
    <nav className={`fixed w-full z-50 transition-all duration-500 ${scrolled ? 'bg-white/95 backdrop-blur-md py-4 shadow-sm' : 'bg-navy/20 backdrop-blur-[2px] py-6'}`}>
      <div className="max-w-7xl mx-auto px-6 md:px-12 flex justify-between items-center">
        <Link to="/" className={`text-2xl font-serif font-bold tracking-tighter shrink-0 transition-colors ${scrolled ? 'text-navy' : 'text-white'}`}>
          DARINERO<span className="text-copper">.</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden xl:flex items-center space-x-6 2xl:space-x-9 ml-8">
          {navLinks.map((link) => (
            link.path === EVENTS_PATH && eventLinks.length > 0 ? (
              <div
                key={link.path}
                className="relative"
                onMouseEnter={() => setEventsOpen(true)}
                onMouseLeave={() => setEventsOpen(false)}
                onFocus={() => setEventsOpen(true)}
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setEventsOpen(false); }}
                onKeyDown={e => { if (e.key === 'Escape') setEventsOpen(false); }}
              >
                <Link
                  to={link.path}
                  aria-haspopup="true"
                  aria-expanded={eventsOpen}
                  className={`flex items-center gap-1 text-[13px] font-medium uppercase tracking-wider whitespace-nowrap transition-colors hover:text-copper ${location.pathname === link.path ? 'text-copper' : scrolled ? 'text-navy' : 'text-white'}`}
                >
                  {link.name} <ChevronDown size={14} className={`transition-transform ${eventsOpen ? 'rotate-180' : ''}`} />
                </Link>
                {eventsOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-full pt-4 z-50">
                    <ul className="bg-white shadow-xl border border-gray-100 min-w-[320px] py-3">
                      {eventLinks.map(ev => (
                        <li key={ev.path}><Link to={ev.path} className="block px-6 py-2.5 text-sm text-navy whitespace-nowrap hover:bg-offwhite hover:text-copper transition-colors">{ev.name}</Link></li>
                      ))}
                      <li className="border-t border-gray-100 mt-2 pt-2"><Link to={EVENTS_PATH} className="block px-6 py-2.5 text-xs uppercase tracking-widest font-bold text-copper">Всички подаръци за събития →</Link></li>
                    </ul>
                  </div>
                )}
              </div>
            ) : <Link
              key={link.path}
              to={link.path}
              className={`text-[13px] font-medium uppercase tracking-wider whitespace-nowrap transition-colors hover:text-copper ${scrolled ? (location.pathname === link.path ? 'text-copper' : 'text-navy') : (location.pathname === link.path ? 'text-copper' : 'text-white')}`}
            >
              {link.name}
            </Link>
          ))}
        </div>

        {/* Mobile Toggle */}
        <button type="button" className={`xl:hidden ${scrolled ? 'text-navy' : 'text-white'}`} onClick={() => setIsOpen(!isOpen)} aria-label={isOpen ? 'Затвори менюто' : 'Отвори менюто'} aria-expanded={isOpen} aria-controls="mobile-menu">
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            id="mobile-menu"
            className="absolute top-full left-0 w-full bg-white border-t border-softgray shadow-xl xl:hidden max-h-[80vh] overflow-y-auto"
          >
            <div className="flex flex-col p-8 space-y-6">
              {navLinks.map((link) => (
                <React.Fragment key={link.path}>
                  <Link to={link.path} className="text-xl font-serif text-navy hover:text-copper transition-colors">{link.name}</Link>
                  {link.path === EVENTS_PATH && eventLinks.length > 0 && (
                    <div className="pl-4 border-l-2 border-copper/30 space-y-3">
                      {eventLinks.map(ev => <Link key={ev.path} to={ev.path} className="block text-base text-navy hover:text-copper">{ev.name}</Link>)}
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
