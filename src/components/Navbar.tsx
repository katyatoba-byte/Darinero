import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, ChevronDown } from 'lucide-react';
import { useContent } from '../content';
import { getIndustries } from '../industries';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { caseStudies } = useContent();
  const industries = getIndustries(caseStudies);
  const [indOpen, setIndOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setIndOpen(false);
  }, [location]);

  const navLinks = [
    { name: 'Начало', path: '/' },
    { name: 'Каталог', path: '/katalozi' },
    { name: 'КОЛЕДНИ ПОДАРЪЦИ', path: '/category/christmas-brands' },
    { name: 'Case Studies', path: '/case-studies' },
    { name: 'Концепции', path: '/concepts' },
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
            <React.Fragment key={link.path}>
              <Link
                to={link.path}
                className={`text-[13px] font-medium uppercase tracking-wider whitespace-nowrap transition-colors hover:text-copper ${scrolled ? (location.pathname === link.path ? 'text-copper' : 'text-navy') : (location.pathname === link.path ? 'text-copper' : 'text-white')}`}
              >
                {link.name}
              </Link>
              {link.path === '/case-studies' && industries.length > 0 && (
                <div className="relative" onMouseEnter={() => setIndOpen(true)} onMouseLeave={() => setIndOpen(false)}>
                  <button
                    type="button"
                    className={`flex items-center gap-1 text-[13px] font-medium uppercase tracking-wider whitespace-nowrap transition-colors hover:text-copper ${location.search.includes('industriya=') ? 'text-copper' : scrolled ? 'text-navy' : 'text-white'}`}
                    aria-expanded={indOpen}
                    aria-haspopup="true"
                    aria-controls="industries-menu"
                    onClick={() => setIndOpen(o => !o)}
                    onKeyDown={e => { if (e.key === 'Escape') setIndOpen(false); }}
                  >
                    Индустрии <ChevronDown size={14} className={`transition-transform ${indOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {indOpen && (
                    <div id="industries-menu" className="absolute left-1/2 -translate-x-1/2 top-full pt-4 z-50" onKeyDown={e => { if (e.key === 'Escape') setIndOpen(false); }}>
                      <ul className="bg-white shadow-xl border border-gray-100 min-w-[320px] py-3">
                        {industries.map(ind => (
                          <li key={ind.slug}>
                            <Link to={`/case-studies?industriya=${ind.slug}`} className="flex justify-between gap-6 px-6 py-2.5 text-sm text-navy hover:bg-offwhite hover:text-copper transition-colors">
                              <span className="whitespace-nowrap">{ind.name}</span><span className="text-navy/50">{ind.count}</span>
                            </Link>
                          </li>
                        ))}
                        <li className="border-t border-gray-100 mt-2 pt-2">
                          <Link to="/case-studies" className="block px-6 py-2.5 text-xs uppercase tracking-widest font-bold text-copper">Всички проекти →</Link>
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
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
                  <Link
                    to={link.path}
                    className="text-xl font-serif text-navy hover:text-copper transition-colors"
                  >
                    {link.name}
                  </Link>
                  {link.path === '/case-studies' && industries.length > 0 && (
                    <div className="pl-4 border-l-2 border-copper/30 space-y-3">
                      <p className="text-xs uppercase tracking-widest font-bold text-navy/60">Проекти по индустрии</p>
                      {industries.map(ind => (
                        <Link key={ind.slug} to={`/case-studies?industriya=${ind.slug}`} className="block text-base text-navy hover:text-copper">{ind.name} <span className="text-navy/50">({ind.count})</span></Link>
                      ))}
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
