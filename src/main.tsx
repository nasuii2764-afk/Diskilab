import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './lib/toast';
import './styles.css';
import './styles-refresh.css';
import './animations.css';

const platform =
  (window as any).Capacitor?.isNativePlatform?.() ? 'native' :
  (window as any).diskiDesktop?.isElectron ? 'electron' :
  'web';
document.documentElement.dataset.platform = platform;

if (platform === 'web' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
} else if ('serviceWorker' in navigator) {
  // APK·EXE는 앱 파일을 직접 읽는다. 이전 버전이 남긴 서비스 워커 캐시를 지운다.
  void navigator.serviceWorker
    .getRegistrations?.()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .catch(() => undefined);
  if (typeof caches !== 'undefined') {
    void caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('diski-')).map((key) => caches.delete(key))))
      .catch(() => undefined);
  }
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
