import React, { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import Home from './pages/Home';
import { ssrMain, ssrPath } from './ssr';
// Every page except the home page is loaded on demand, so the first visit downloads less JavaScript.
const Services = lazy(() => import('./pages/Services'));
const CaseStudies = lazy(() => import('./pages/CaseStudies'));
const CaseStudyDetail = lazy(() => import('./pages/CaseStudyDetail'));
const Concepts = lazy(() => import('./pages/Concepts'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Categories = lazy(() => import('./pages/Categories'));
const CategoryDetail = lazy(() => import('./pages/CategoryDetail'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Catalogs = lazy(() => import('./pages/Catalogs'));
const ThemePage = lazy(() => import('./pages/ThemePage'));
const Privacy = lazy(() => import('./pages/Privacy'));
const CookiePolicy = lazy(() => import('./pages/CookiePolicy'));
const OfficeBox = lazy(() => import('./pages/OfficeBox'));
const Resources = lazy(() => import('./pages/Resources'));
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));

// While a page's code loads: on the first visit keep the server-rendered text, later show an empty area.
const PageFallback = () => {
  const { pathname } = useLocation();
  return pathname === ssrPath && ssrMain
    ? <div className="ssr" dangerouslySetInnerHTML={{ __html: ssrMain }} />
    : <div className="min-h-screen" />;
};
import { captureUtm } from './leads';
import { initAnalytics, trackPageView } from './analytics';
import CookieConsent from './components/CookieConsent';
import { useContent } from './content';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// Sets a meaningful <title> and meta description for every page.
const PageMeta = () => {
  const { pathname } = useLocation();
  const { settings, categories, products, caseStudies, themePages, resources } = useContent();
  useEffect(() => {
    const [, section, id] = pathname.split('/');
    // Keep identical to the titles in public/_seo.php.
    const fixed: Record<string, string> = {
      services: 'Дизайн, брандиране и доставка на корпоративни подаръци',
      'case-studies': 'Реализирани проекти за корпоративни подаръци',
      concepts: 'Концепции за корпоративни подаръци',
      about: 'За нас – партньор за корпоративни подаръци',
      contact: 'Запитване и оферта за корпоративни подаръци',
      categories: 'Корпоративни подаръчни кутии – всички продукти',
      'kutia-za-ofisa': 'Кутия за офиса с месечна доставка',
      katalozi: 'Каталози с корпоративни подаръци – идеи и цени',
      'politika-za-poveritelnost': 'Политика за поверителност',
      'politika-za-biskvitki': 'Политика за бисквитки',
      resursi: 'Идеи и съвети за корпоративни подаръци',
    };
    let page = fixed[section] || '';
    let description = settings.siteDescription;
    if (section === 'kutia-za-ofisa') description = 'Месечна кутия за офиса с кафе, чай, сладки и български вкусове за екипа. Плюс подаръци за рождени дни и нови служители. Поискайте месечен план.';
    if (section === 'category') {
      const c = categories.find(x => x.id === id);
      if (c) { page = c.seoTitle || c.title; description = c.metaDescription || c.description || description; }
    } else if (section === 'product') {
      const p = products.find(x => x.id === id);
      if (p) { page = p.seoTitle || p.title; description = p.metaDescription || p.positioning || description; }
    } else if (!id && themePages.some(t => t.id === section)) {
      const t = themePages.find(x => x.id === section)!;
      page = t.seoTitle || t.name; description = t.metaDescription || description;
    } else if (section === 'resursi' && id) {
      const r = (resources || []).find(x => x.id === id);
      if (r) { page = r.seoTitle || r.title; description = r.metaDescription || r.answer || description; }
    } else if (section === 'case-study') {
      const cs = caseStudies.find(x => x.id === id);
      if (cs) { page = cs.seoTitle || cs.title; description = cs.metaDescription || cs.shortSummary || description; }
    }
    document.title = page ? `${page} | DARINERO` : settings.siteTitle;
    trackPageView(pathname);
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.appendChild(meta); }
    meta.setAttribute('content', description);
  }, [pathname, settings, categories, products, caseStudies, themePages, resources]);
  return null;
};

export default function App() {
  const { themePages, settings } = useContent();
  useEffect(() => { captureUtm(); initAnalytics({ ga4Id: settings.ga4Id, metaPixelId: settings.metaPixelId }); }, []);
  return (
    <Router>
      <ScrollToTop />
      <PageMeta />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:bg-white focus:text-navy focus:px-4 focus:py-2 focus:shadow-lg">Към съдържанието</a>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-grow" id="main" tabIndex={-1}>
          <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Services />} />
            <Route path="/case-studies" element={<CaseStudies />} />
            <Route path="/case-study/:id" element={<CaseStudyDetail />} />
            <Route path="/concepts" element={<Concepts />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/category/:id" element={<CategoryDetail />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/kutia-za-ofisa" element={<OfficeBox />} />
            <Route path="/katalozi" element={<Catalogs />} />
            <Route path="/politika-za-poveritelnost" element={<Privacy />} />
            <Route path="/politika-za-biskvitki" element={<CookiePolicy />} />
            <Route path="/resursi" element={<Resources />} />
            <Route path="/resursi/:id" element={<ResourceDetail />} />
            {themePages.filter(t => t.id && !t.hidden).map(t => (
              <Route key={t.id} path={'/' + t.id} element={<ThemePage slug={t.id} />} />
            ))}
          </Routes>
          </Suspense>
        </div>
        <Footer />
        <BackToTop />
      </div>
      <CookieConsent />
    </Router>
  );
}
