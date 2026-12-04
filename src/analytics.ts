// Measurement for darinero.com: GA4 (and optionally Meta Pixel), loaded only after the visitor agrees.
// Every event also goes to window.dataLayer, so Google Tag Manager can be added later without code changes.
// IDs come from the admin settings (ga4Id, metaPixelId); without them nothing is loaded and no banner is shown.

type Consent = { analytics: boolean; marketing: boolean };
const CONSENT_KEY = 'darinero_consent';
const w = window as any;
w.dataLayer = w.dataLayer || [];
let ga4Id = '';
let pixelId = '';
let gaLoaded = false;
let pixelLoaded = false;
let lastPage = '';

export function getConsent(): Consent | null {
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
    if (!v || typeof v !== 'object') return null;
    // Ask again after 12 months.
    if (typeof v.at === 'number' && Date.now() - v.at > 365 * 864e5) { localStorage.removeItem(CONSENT_KEY); return null; }
    return v;
  } catch { return null; }
}

function gtag(..._args: unknown[]) { w.dataLayer.push(arguments); }

function loadGa() {
  if (gaLoaded || !ga4Id) return;
  gaLoaded = true;
  w.gtag = gtag;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4Id);
  document.head.appendChild(s);
  gtag('js', new Date());
  gtag('config', ga4Id, { send_page_view: false });
}

function loadPixel() {
  if (pixelLoaded || !pixelId) return;
  pixelLoaded = true;
  /* Meta Pixel base code */
  // eslint-disable-next-line
  (function (f: any, b: any, e: string, v: string) { if (f.fbq) return; const n: any = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []; const t = b.createElement(e); t.async = true; t.src = v; const s0 = b.getElementsByTagName(e)[0]; s0.parentNode.insertBefore(t, s0); })(w, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  w.fbq('init', pixelId);
}

function apply(c: Consent | null) {
  if (c?.analytics && ga4Id) {
    loadGa();
    gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: c.marketing ? 'granted' : 'denied',
      ad_user_data: c.marketing ? 'granted' : 'denied',
      ad_personalization: c.marketing ? 'granted' : 'denied',
    });
  }
  if (c?.marketing && pixelId) loadPixel();
  // Consent withdrawn: stop measuring at once and remove the measurement cookies.
  if (gaLoaded && !c?.analytics) {
    gtag('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  }
  if (pixelLoaded && !c?.marketing && w.fbq) w.fbq('consent', 'revoke');
  if (!c?.analytics) clearCookies(/^_ga/);
  if (!c?.marketing) clearCookies(/^(_fbp|_fbc|_gcl)/);
}

function clearCookies(re: RegExp) {
  const host = location.hostname.replace(/^www\./, '');
  document.cookie.split(';').map(x => x.split('=')[0].trim()).filter(n => re.test(n)).forEach(n => {
    for (const d of ['', '; domain=' + host, '; domain=.' + host]) document.cookie = n + '=; Max-Age=0; path=/' + d;
  });
}

export function setConsent(c: Consent) {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...c, at: Date.now() })); } catch { /* storage unavailable */ }
  apply(c);
  if (c.analytics) { const p = lastPage; lastPage = ''; trackPageView(p || location.pathname); }
}

export function initAnalytics(ids: { ga4Id?: string; metaPixelId?: string }) {
  ga4Id = (ids.ga4Id || '').trim();
  pixelId = (ids.metaPixelId || '').trim();
  const c = getConsent();
  apply(c);
  // The first page view may have been recorded before the tags were loaded: send it again now.
  if (c?.analytics || c?.marketing) { lastPage = ''; trackPageView(location.pathname); }
  // Phone and e-mail clicks anywhere on the site.
  document.addEventListener('click', e => {
    const a = (e.target as HTMLElement)?.closest?.('a') as HTMLAnchorElement | null;
    if (!a) return;
    if (a.href.startsWith('tel:')) track('click_phone', { link_url: a.href });
    else if (a.href.startsWith('mailto:')) track('click_email', { link_url: a.href });
  }, true);
}

export const analyticsConfigured = () => !!(ga4Id || pixelId);

export function track(name: string, params: Record<string, unknown> = {}) {
  w.dataLayer.push({ event: name, ...params });
  const c = getConsent();
  if (gaLoaded && c?.analytics) gtag('event', name, params);
  if (pixelLoaded && c?.marketing) {
    if (name === 'generate_lead') w.fbq('track', 'Lead');
    else if (name === 'view_item') w.fbq('track', 'ViewContent', { content_name: params.item_name });
    else if (name === 'file_download') w.fbq('trackCustom', 'CatalogDownload');
  }
}

export function trackPageView(path: string) {
  if (path === lastPage) return;
  lastPage = path;
  track('page_view', { page_path: path, page_location: location.origin + path, page_title: document.title });
  const c = getConsent();
  if (pixelLoaded && c?.marketing) w.fbq('track', 'PageView');
}

// GA client id from the _ga cookie (only exists after consent); sent with inquiries so that
// "offer sent" and "order" can later be reported to GA4 from the admin panel.
export function gaClientId(): string {
  const m = document.cookie.match(/(?:^|;\s*)_ga=GA\d\.\d\.(\d+\.\d+)/);
  return m ? m[1] : '';
}

// Lowest number in a budget such as "50 - 90 €".
export const budgetValue = (b?: string) => { const m = (b || '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : undefined; };
