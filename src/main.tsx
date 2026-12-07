import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onNeedRefresh() {
        // Auto-update activates the new static asset cache safely without touching IndexedDB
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
