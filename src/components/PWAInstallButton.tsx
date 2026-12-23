<<<<<<< HEAD
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Download, Monitor, Share, Smartphone, Tablet, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { handleTabListKeyDown } from '../utils/tabKeyboard';

const devices = ['Desktop', 'iPhone & iPad', 'Android'] as const;
type Device = (typeof devices)[number];
const icons = { Desktop: Monitor, 'iPhone & iPad': Tablet, Android: Smartphone };

const instructions: Record<Device, ReactNode[]> = {
  Desktop: [
    <>Open Voicepress in <strong>Chrome</strong> or <strong>Edge</strong>.</>,
    <>Select the <strong>Install</strong> icon in the address bar. In Chrome, you can also open <strong>Cast, save, and share</strong> in the browser menu and select <strong>Install page as app</strong>.</>,
    <>Choose <strong>Install</strong> to confirm.</>,
  ],
  'iPhone & iPad': [
    <>Open Voicepress in <strong>Safari</strong> and tap <Share aria-hidden="true" className="inline size-4 align-text-bottom text-accent" /> <strong>Share</strong>.</>,
    <>Scroll down and tap <strong>Add to Home Screen</strong>.</>,
    <>Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</>,
  ],
  Android: [
    <>Open Voicepress in <strong>Chrome</strong>.</>,
    <>Tap the three-dot menu and choose <strong>Install and create shortcut</strong> or <strong>Add to Home screen</strong>.</>,
    <>Tap <strong>Install</strong> and follow the prompts.</>,
  ],
};

const InstallContext = createContext<(() => void) | null>(null);

export function InstallProvider({ children }: { children: ReactNode }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const device = isIOS ? 'iPhone & iPad' : /android/i.test(navigator.userAgent) ? 'Android' : 'Desktop';

  return (
    <InstallContext.Provider value={isInstalled ? null : () => setOpen(true)}>
      {children}
      {open && !isInstalled && (
        <InstallGuide
          device={device}
          install={isInstallable ? install : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </InstallContext.Provider>
  );
}

export function PWAInstallButton({ variant = 'header' }: { variant?: 'header' | 'footer' }) {
  const openGuide = useContext(InstallContext);
  if (!openGuide) return null;

  return (
    <button
      type="button"
      onClick={openGuide}
      aria-haspopup="dialog"
      aria-label={variant === 'header' ? 'Install Voicepress app' : undefined}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-[13px] font-semibold whitespace-nowrap text-ink transition-colors hover:border-accent hover:text-accent"
    >
      <Download className="size-3.5 text-accent" aria-hidden="true" />
      <span>Install App</span>
    </button>
  );
}

function InstallGuide({ device, install, onClose }: {
  device: Device;
  install?: () => Promise<boolean>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(device);
  const [notice, setNotice] = useState('');
  const canInstall = selected === device && install;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const requestInstall = async () => {
    if (!install) return;
    try {
      if (await install()) onClose();
      else setNotice('Installation canceled. You can still install from the browser menu.');
    } catch {
      setNotice('The install prompt could not open. Follow the steps above instead.');
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="install-guide-title"
      aria-describedby="install-guide-description"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const items = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled]):not([tabindex="-1"])');
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      className="install-guide fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/45 backdrop:backdrop-blur-[3px]"
    >
      <div className="flex max-h-[calc(100dvh-2rem-2px)] flex-col">
        <div className="flex items-center gap-2 border-b border-line px-3 py-4 min-[360px]:gap-3 min-[360px]:px-4 sm:px-6 sm:py-5 [@media(max-height:480px)]:py-2">
          <img src="/icon.svg" alt="" className="size-8 shrink-0 min-[360px]:size-10 sm:size-12" />
          <div className="flex-1">
            <h2 id="install-guide-title" className="font-display text-lg leading-tight font-semibold tracking-tight min-[360px]:text-xl sm:text-2xl">
              Install Voicepress
            </h2>
            <p id="install-guide-description" className="mt-1 hidden text-xs leading-5 text-ink-secondary min-[360px]:block sm:text-[13px]">
              Launch Studio from your device.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close install instructions"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-canvas hover:text-accent"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 [@media(max-height:480px)]:py-3">
          <div
            role="tablist"
            aria-label="Installation device"
            onKeyDown={(e) => handleTabListKeyDown(e, devices, selected, setSelected)}
            className="grid grid-cols-[1fr_1.35fr_1fr] gap-1 rounded-xl border border-line bg-surface-muted p-1"
          >
            {devices.map((label, index) => {
              const Icon = icons[label];
              return (
                <button
                  key={label}
                  id={`device-${index}`}
                  role="tab"
                  type="button"
                  aria-selected={selected === label}
                  aria-controls="install-steps"
                  tabIndex={selected === label ? 0 : -1}
                  onClick={() => setSelected(label)}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-ink-secondary transition-colors hover:text-accent aria-selected:bg-surface aria-selected:text-accent aria-selected:shadow-xs aria-selected:ring-1 aria-selected:ring-line sm:text-[13px]"
                >
                  <Icon aria-hidden="true" className="hidden size-4 min-[460px]:block" />
                  {label}
                </button>
              );
            })}
          </div>

          <div id="install-steps" role="tabpanel" tabIndex={0} aria-labelledby={`device-${devices.indexOf(selected)}`}>
            <ol className="mt-5 space-y-4 text-[13px] leading-relaxed text-ink-secondary sm:text-sm [&_strong]:font-semibold [&_strong]:text-ink">
              {instructions[selected].map((step, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            {selected === 'Desktop' && (
              <p className="mt-5 rounded-xl border border-line bg-canvas p-3 text-[13px] leading-5 text-ink-secondary">
                <strong className="font-semibold text-ink">Safari on Mac</strong> &middot; Choose File &rarr; Add to Dock, then click Add.
              </p>
            )}
            {selected === device && notice && <p role="status" className="mt-4 text-sm text-ink-secondary">{notice}</p>}
          </div>
        </div>

        <div className="border-t border-line px-4 py-4 sm:px-6 [@media(max-height:480px)]:py-2">
          <button
            type="button"
            onClick={canInstall ? requestInstall : () => dialog.current?.close()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            {canInstall ? <><Download aria-hidden="true" className="size-4" /> Install Voicepress</> : <><Check aria-hidden="true" className="size-4" /> Done</>}
          </button>
        </div>
      </div>
    </dialog>
=======
import { useEffect, useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleTrigger}
          aria-label="Install Voicepress app"
          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315] hover:bg-[#F6F7F8] sm:min-h-0 sm:min-w-0 sm:px-3"
        >
          <Download className="h-3.5 w-3.5 text-[#C43A28]" aria-hidden="true" />
          <span className="hidden sm:inline">Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-[#111315] transition-colors hover:text-[#C43A28] sm:min-h-0"
        >
          <Download className="h-3.5 w-3.5 text-[#C43A28]" aria-hidden="true" />
          <span>Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111315]/50 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DFE3E8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Voicepress app icon"
                  className="h-11 w-11 shrink-0 rounded-xl"
                />
                <div>
                  <h2
                    id="install-guide-title"
                    className="font-display text-xl font-semibold text-[#111315]"
                  >
                    Install Voicepress
                  </h2>
                  <p className="text-xs text-[#68707A]">
                    Desktop &amp; mobile web app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#68707A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#4A515A]">
              <div className="rounded-xl border border-[#EAEDF0] bg-[#FAFBFD] p-4">
                <div className="flex items-center gap-2 font-semibold text-[#111315]">
                  <Smartphone className="h-4 w-4 text-[#C43A28]" aria-hidden="true" />
                  <span>iPhone &amp; iPad (Safari)</span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                  <li>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#111315]">
                      Share <Share className="h-3 w-3" aria-hidden="true" />
                    </span>{' '}
                    button in Safari.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-[#111315]">Add to Home Screen</strong>.
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-[#EAEDF0] bg-[#FAFBFD] p-4">
                <div className="flex items-center gap-2 font-semibold text-[#111315]">
                  <Monitor className="h-4 w-4 text-[#244F7A]" aria-hidden="true" />
                  <span>Desktop &amp; Android</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed">
                  Open this page in Chrome, Edge, or Safari, then choose{' '}
                  <strong className="text-[#111315]">Install Voicepress</strong> from the address bar icon or browser menu (or <strong className="text-[#111315]">Add to Dock</strong> on macOS Safari).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#111315] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2A2F36]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  );
}
