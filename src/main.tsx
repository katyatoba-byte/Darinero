import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ContentProvider } from './content';

// Report JavaScript errors (once per message per page) so broken pages get noticed.
const reported = new Set<string>();
function reportError(msg: string, src = '') {
  if (!msg || reported.size > 5 || reported.has(msg)) return;
  reported.add(msg);
  try { navigator.sendBeacon?.('/api/log.php', new Blob([JSON.stringify({ msg, src, page: location.pathname })], { type: 'application/json' })); } catch { /* ignore */ }
}
window.addEventListener('error', e => { if (e.message && !/ResizeObserver|Script error/.test(e.message)) reportError(e.message, `${e.filename || ''}:${e.lineno || ''}`); });
window.addEventListener('unhandledrejection', e => reportError(String((e.reason && (e.reason.message || e.reason)) || 'unhandled rejection')));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContentProvider>
      <App />
    </ContentProvider>
  </StrictMode>,
);
