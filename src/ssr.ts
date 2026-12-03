// The server renders each page's text inside #root (see public/index.php). Capture it before React
// mounts, so a lazily loaded page can keep showing that text instead of a blank screen while its code loads.
const raw = typeof document !== 'undefined' ? document.getElementById('root')?.innerHTML || '' : '';
export const ssrMain = (raw.match(/<main>([\s\S]*)<\/main>/) || ['', ''])[1];
export const ssrPath = typeof location !== 'undefined' ? location.pathname : '';
