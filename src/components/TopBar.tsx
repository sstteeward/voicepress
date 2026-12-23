import {Preferences} from './Preferences';
import type { AppView } from '../types/studio';
import { PWAInstallButton } from './PWAInstallButton';
import { Wordmark } from './Wordmark';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  savedCount: number;
}

export function TopBar({
  activeView,
  onSelectView,
  savedCount,
}: TopBarProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'library', label: savedCount > 0 ? `Saved (${savedCount})` : 'Saved' },
    { id: 'voices', label: 'Voice Guide' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[1fr_auto] items-center px-4 pt-2 sm:flex sm:h-[72px] sm:justify-between sm:gap-4 sm:px-6 sm:pt-0 lg:px-8 2xl:max-w-[1440px]">
        <button
          type="button"

          onClick={() => onSelectView('studio')}
          className="min-h-11 justify-self-start rounded-md transition-opacity hover:opacity-80"
        >
          <Wordmark compact />
        </button>

        <nav
          aria-label="Primary navigation"
          className="col-span-2 row-start-2 flex items-center justify-between gap-3 text-[13px] font-medium text-ink-secondary sm:gap-6 lg:gap-8"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={activeView === item.id ? 'page' : undefined}
              onClick={() => onSelectView(item.id)}
              className="relative inline-flex min-h-11 items-center whitespace-nowrap transition-colors hover:text-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent"
            >
              {item.label}
              {activeView === item.id && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent sm:bottom-1" />
              )}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-1"><Preferences/><PWAInstallButton variant="header" /></div>
      </div>
    </header>
  );
}
