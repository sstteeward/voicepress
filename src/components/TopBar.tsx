import type { AppView } from '../types/studio';
import { PWAInstallButton } from './PWAInstallButton';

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
    <header className="sticky top-0 z-30 border-b border-[#DFE3E8] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-8 sm:px-6 lg:px-8 2xl:max-w-[1440px]">
        <button
          type="button"
          onClick={() => onSelectView('studio')}
          className="font-display shrink-0 whitespace-nowrap text-[18px] font-semibold tracking-tight text-[#111315] transition-opacity hover:opacity-80 sm:text-[22px]"
        >
          Voicepress
        </button>

        <div className="flex items-center gap-2 sm:gap-6">
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2.5 sm:gap-7"
          >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`relative inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap py-2 text-xs font-medium transition-colors duration-150 sm:min-h-0 sm:text-sm ${
                  isActive
                    ? 'text-[#111315]'
                    : 'text-[#68707A] hover:text-[#111315]'
                }`}
              >
                {item.id === 'voices' ? (
                  <span>
                    Voice<span className="sm:hidden">s</span>
                    <span className="hidden sm:inline">&nbsp;Guide</span>
                  </span>
                ) : (
                  item.label
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#C43A28]"
                  />
                )}
              </button>
            );
          })}
          </nav>
          <PWAInstallButton variant="header" />
        </div>
      </div>
    </header>
  );
}
