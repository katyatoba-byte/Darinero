import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X } from 'lucide-react';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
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
            <Link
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
                <Link
                  key={link.path}
                    to={link.path}
                    className="text-xl font-serif text-navy hover:text-copper transition-colors"
                  >
                    {link.name}
                  </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
