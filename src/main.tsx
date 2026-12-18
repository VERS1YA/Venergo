import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initVisibilityPause} from './utils/clock.ts';

initVisibilityPause();
createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let isRefreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || isRefreshing) return;
    isRefreshing = true;
    window.location.reload();
  });

  const checkForUpdate = () => {
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {});
  };

  checkForUpdate();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    checkForUpdate();
  });
}
