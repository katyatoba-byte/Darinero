import React, { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import Home from './pages/Home';
import { ssrMain, ssrPath } from './ssr';
import { EMPLOYEES_CATEGORY, EMPLOYEES_PATH } from './paths';
// Every page except the home page is loaded on demand, so the first visit downloads less JavaScript.
const Services = lazy(() => import('./pages/Services'));
const CaseStudies = lazy(() => import('./pages/CaseStudies'));
const CaseStudyDetail = lazy(() => import('./pages/CaseStudyDetail'));
const Concepts = lazy(() => import('./pages/Concepts'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Categories = lazy(() => import('./pages/Categories'));
const CategoryDetail = lazy(() => import('./pages/CategoryDetail'));
const EmployeeGifts = lazy(() => import('./pages/EmployeeGifts'));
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

const metaDescription = () => document.querySelector('meta[name="description"]');
// The description public/index.php wrote for the first page (canonical is only present when PHP rendered it).
const ssrDescription = document.querySelector('link[rel="canonical"]') ? metaDescription()?.getAttribute('content') || '' : '';

// Same shortening as trim_text() in public/_seo.php.
const trimText = (text?: string, len = 160) => {
  const s = (text || '').replace(/•/g, '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(s);
  return chars.length > len ? chars.slice(0, len - 1).join('').trimEnd() + '…' : s;
};
const titles = (items?: { title?: string }[]) => (items || []).map(x => x.title).join(', ');

// Sets a meaningful <title> and meta description for every page.
const PageMeta = () => {
  const { pathname } = useLocation();
  const { settings, categories, products, caseStudies, themePages, resources, concepts, services } = useContent();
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
    // Keep identical to the descriptions in public/_seo.php.
    const fixedDescription: Record<string, string> = {
      services: `Услуги на DARINERO: ${titles(services)}.`,
      'case-studies': `Реални проекти на DARINERO за корпоративни подаръци: ${caseStudies.map(x => x.client).filter(Boolean).join(', ')}.`,
      concepts: `Концепции за корпоративни подаръци: ${titles(concepts)}.`,
      about: 'DARINERO (Даринеро ООД) – партньор за корпоративни подаръци: концепция, подбор на продукти, персонализация с лого и доставка.',
      contact: `Свържете се с DARINERO за корпоративни подаръци: ${settings.email || ''}, ${settings.phone || ''}. Отговаряме с оферта до 1 работен ден.`,
      categories: `Каталог с корпоративни подаръци и подаръчни кутии: ${titles(categories)}.`,
      'kutia-za-ofisa': 'Определяте месечен бюджет и всеки месец получавате различни сезонни продукти за целия офис. Поискайте месечен план от DARINERO.',
      katalozi: 'Разгледайте каталозите на Darinero с готови и персонализирани корпоративни подаръци за Коледа, 8 март, onboarding и бизнес партньори.',
      'politika-za-poveritelnost': 'Как Даринеро ООД събира, използва и пази личните данни от формите за запитване, каталог и бюлетин, и какви са вашите права.',
      'politika-za-biskvitki': 'Кои бисквитки използва darinero.com, за какво служат, колко дълго се пазят и как да промените избора си.',
      resursi: 'Конкретни отговори за корпоративните подаръци: цени и бюджети, срокове за брандиране, доставка до много адреси, годишно планиране. Основани на реални поръчки.',
    };
    let description = fixedDescription[section] || settings.siteDescription;
    if (section === 'category' || pathname === EMPLOYEES_PATH) {
      const c = categories.find(x => x.id === (pathname === EMPLOYEES_PATH ? EMPLOYEES_CATEGORY : id));
      if (c) { page = c.seoTitle || c.title; description = trimText(c.metaDescription || c.description) || description; }
    } else if (section === 'product') {
      const p = products.find(x => x.id === id);
      if (p) { page = p.seoTitle || p.title; description = trimText(p.metaDescription || `${p.positioning || ''}. ${p.description || ''}`); }
    } else if (!id && themePages.some(t => t.id === section)) {
      const t = themePages.find(x => x.id === section)!;
      page = t.seoTitle || t.name; description = trimText(t.metaDescription ?? t.intro) || description;
    } else if (section === 'resursi' && id) {
      const r = (resources || []).find(x => x.id === id);
      if (r) { page = r.seoTitle || r.title; description = trimText(r.metaDescription || r.answer) || description; }
    } else if (section === 'case-study') {
      const cs = caseStudies.find(x => x.id === id);
      if (cs) { page = cs.seoTitle || cs.title; description = trimText(cs.metaDescription) || trimText(cs.shortSummary) || trimText(cs.summary) || description; }
    }
    document.title = page ? `${page} | DARINERO` : settings.siteTitle;
    trackPageView(pathname);
    if (pathname === ssrPath && ssrDescription) description = ssrDescription;
    let meta = metaDescription();
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.appendChild(meta); }
    meta.setAttribute('content', description);
  }, [pathname, settings, categories, products, caseStudies, themePages, resources, concepts, services]);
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
            <Route path={EMPLOYEES_PATH} element={<EmployeeGifts />} />
            <Route path={`/category/${EMPLOYEES_CATEGORY}`} element={<Navigate to={EMPLOYEES_PATH} replace />} />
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
