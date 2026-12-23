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
  );
}
