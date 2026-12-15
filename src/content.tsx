import React, { createContext, useContext, useEffect, useState } from 'react';
import defaults from './data/default-content.json';
import { Category, Concept, Product, Service, ProcessStep } from './types';

export interface CaseStudy {
  id: string;
  title: string;
  subtitle?: string;
  shortSummary?: string;
  cardImage?: string;
  image?: string;
  summary?: string;
  challenge?: string;
  solution?: string;
  results?: string[];
  testimonial?: { text: string; author: string; company: string };
  gallery?: string[];
  feedbackImages?: string[];
  feedbackText?: string;
  client?: string;
  industry?: string;
  occasion?: string;
  quantity?: string;
  services?: string[];
  // Optional extras – a case study without them looks exactly as before.
  seoTitle?: string;
  metaDescription?: string;
  imageAlt?: string;
  galleryAlts?: string[];
  summaryTitle?: string;
  challengeTitle?: string;
  solutionTitle?: string;
  resultsTitle?: string;
  eventsTitle?: string;
  events?: string[];
  eventsNote?: string;
  faqs?: { question: string; answer: string }[];
  ctaTop?: string;
  ctaMiddle?: string;
  ctaBottomTitle?: string;
  ctaBottomText?: string;
  ctaBottom?: string;
}

export interface SiteSettings {
  siteTitle: string;
  siteDescription: string;
  email: string;
  phone: string;
  address: string;
  footerLocation: string;
  instagram?: string;
  linkedin?: string;
  facebook?: string;
  inquiryEmail?: string;
  generalFaqs: { question: string; answer: string }[];
  priceVatNote?: string;
  ga4Id?: string;
  metaPixelId?: string;
  companyId?: string;
  privacyUpdated?: string;
  bannerEnabled?: boolean;
  bannerText?: string;
  bannerButton?: string;
  bannerLink?: string;
}

export interface GiftCatalog {
  id: string;
  title: string;
  occasion: string;
  status: 'active' | 'upcoming' | 'archived' | string;
  description?: string;
  priceRange?: string;
  pages?: string;
  cover?: string;
  pdf?: string;
  mailchimpTag?: string;
  link?: string;
}

export interface GiftSet {
  name: string;
  description?: string;
  price?: string;
  type?: string;
  withLogo?: boolean;
  hidden?: boolean;
  image?: string;
}

export interface ThemePage {
  id: string;
  name: string;
  hidden?: boolean;
  seoTitle?: string;
  metaDescription?: string;
  h1?: string;
  intro?: string;
  deadlineEnabled?: boolean;
  deadline?: string;
  giftSets?: GiftSet[];
  faqs?: { question: string; answer: string }[];
  sections?: { heading: string; text: string }[];
  relatedProducts?: string[];
  relatedCategories?: string[];
  relatedCaseStudies?: string[];
  footer?: boolean;
}

export interface ResourceSection {
  heading?: string;
  text?: string;
  table?: string[];
}

export interface Resource {
  id: string;
  title: string;
  hidden?: boolean;
  seoTitle?: string;
  metaDescription?: string;
  answer?: string;
  sections?: ResourceSection[];
  author?: string;
  updated?: string;
  image?: string;
  relatedProducts?: string[];
  relatedThemes?: string[];
  relatedCaseStudies?: string[];
  faqs?: { question: string; answer: string }[];
  showCalculator?: boolean;
}

export interface SiteContent {
  settings: SiteSettings;
  concepts: (Concept & { link?: string })[];
  categories: Category[];
  products: Product[];
  services: Service[];
  processSteps: ProcessStep[];
  caseStudies: CaseStudy[];
  catalogs: GiftCatalog[];
  themePages: ThemePage[];
  resources: Resource[];
}

const DEFAULTS = defaults as unknown as SiteContent;

// Merge loaded content over defaults so a missing section never breaks a page.
function normalize(data: any): SiteContent {
  if (!data || typeof data !== 'object') return DEFAULTS;
  const out: any = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof SiteContent)[]) {
    if (key === 'settings') {
      out.settings = { ...DEFAULTS.settings, ...(data.settings || {}) };
    } else if (Array.isArray(data[key])) {
      out[key] = data[key];
    }
  }
  return out as SiteContent;
}

const ContentContext = createContext<SiteContent>(DEFAULTS);

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const embedded = typeof window !== 'undefined' ? (window as any).__DARINERO_CONTENT__ : null;
  const [content, setContent] = useState<SiteContent | null>(embedded ? normalize(embedded) : null);

  useEffect(() => {
    if (embedded) return;
    let done = false;
    const fallback = setTimeout(() => {
      if (!done) { done = true; setContent(DEFAULTS); }
    }, 4000);
    fetch('/api/content.php', { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (!done) { done = true; setContent(normalize(data)); } })
      .catch(() => { if (!done) { done = true; setContent(DEFAULTS); } })
      .finally(() => clearTimeout(fallback));
    return () => clearTimeout(fallback);
  }, []);

  if (!content) {
    return <div className="min-h-screen bg-white" aria-busy="true" />;
  }
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}

export function useContent() {
  return useContext(ContentContext);
}
