import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import { InstallProvider } from './components/PWAInstallButton';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Service worker registration is optional in restricted iframe previews.
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <InstallProvider>
    <App />
  </InstallProvider>
);
