import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import './index.css';
import { initSentry, initPostHog } from './lib/monitoring';
import { ErrorBoundary } from './components/ErrorBoundary';
import { registerSW } from 'virtual:pwa-register';
import { reloadOnce, STALE_RELOAD_KEY } from './lib/staleBuild';

// index.php's canonical/og:url are for crawlers; App.tsx sets them per route from here on, so drop the server copies
document.querySelectorAll('[data-ssr]').forEach((el) => el.remove());

// Register PWA Service Worker
const isDev = import.meta.env.DEV;
const updateSW = registerSW({
  onNeedRefresh() {
    if (isDev) {
      console.log('New content available, refreshing.');
      return;
    }
    // Activate the new production bundle immediately so users do not stay on
    // stale auth/UI code cached by the service worker.
    void updateSW(true);
  },
  onOfflineReady() {
    if (isDev) console.log('App is ready to work offline.');
  },
});

// After a deploy, an open tab may ask for chunk files that no longer exist: reload once to get the new build.
window.addEventListener('vite:preloadError', (e) => {
  if (reloadOnce(sessionStorage, () => window.location.reload())) e.preventDefault();
});
window.addEventListener('load', () => setTimeout(() => { try { sessionStorage.removeItem(STALE_RELOAD_KEY); } catch { /* blocked */ } }, 10_000));

// Initialize monitoring before rendering
initSentry();
initPostHog();

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } });

const rootElement = document.getElementById('root')!;
const app = (
  <StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </HelmetProvider>
    </ErrorBoundary>
  </StrictMode>
);

createRoot(rootElement).render(app);
