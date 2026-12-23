import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
<<<<<<< HEAD
import { InstallProvider } from './components/PWAInstallButton';
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Service worker registration is optional in restricted iframe previews.
    },
  });
}

<<<<<<< HEAD
createRoot(document.getElementById('root')!).render(
  <InstallProvider>
    <App />
  </InstallProvider>
);
=======
createRoot(document.getElementById('root')!).render(<App />);
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
