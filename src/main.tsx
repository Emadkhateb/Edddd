import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  const isIgnorableRuntimeNoise = (msg: string) => {
    const lower = msg.toLowerCase();
    return (
      lower.includes('websocket') ||
      lower.includes('resizeobserver loop') ||
      lower.includes('aborterror')
    );
  };

  window.addEventListener('error', (event) => {
    const msg = String(event.message || event.error?.message || '');
    if (isIgnorableRuntimeNoise(msg)) return;
    try {
      console.error('[Edit.Adel Global Error]', event.error || msg);
    } catch {
      // ignore console failures
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason || '');
    if (isIgnorableRuntimeNoise(msg)) return;
    event.preventDefault();
    try {
      console.error('[Edit.Adel Unhandled Rejection]', reason);
    } catch {
      // ignore console failures
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // ignore service worker registration errors in restricted previews
      });
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
