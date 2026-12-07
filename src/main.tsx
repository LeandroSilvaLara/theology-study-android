import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          void registration.update().catch(() => {});
        }
      },
      onNeedRefresh() {
        // Avoid reloading mid-OAuth callback; otherwise activate the new static bundle safely without touching IndexedDB
        if (!window.location.search.includes('code=')) {
          void updateSW(true);
        }
      },
      onOfflineReady() {
        // App shell ready for offline study
      },
    });
  } catch {
    // Ignore service worker registration errors in restricted preview sandboxes
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
