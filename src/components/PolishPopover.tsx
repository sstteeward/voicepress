import { useEffect, useRef, useState } from 'react';
import { Loader2, SlidersHorizontal, X } from 'lucide-react';
import type { AudioPolishSettings } from '../types/studio';
import {
  AUDIO_BED_OPTIONS,
  DEFAULT_POLISH_SETTINGS,
  isPolishActive,
} from '../utils/audioPolish';

interface PolishPopoverProps {
  disabled?: boolean;
  settings: AudioPolishSettings;
  isApplying: boolean;
  previewActive: boolean;
  onChange: (settings: AudioPolishSettings) => void;
  onTogglePreview: () => void;
}

export function PolishPopover({
  disabled = false,
  settings,
  isApplying,
  previewActive,
  onChange,
  onTogglePreview,
}: PolishPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const active = isPolishActive(settings);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-label="Audio polish and music bed"
        onClick={() => setOpen((prev) => !prev)}
<<<<<<< HEAD
        className={`flex size-10 items-center justify-center gap-2 rounded-lg border text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-3 ${
          active || open
            ? 'border-[#C43A28] bg-[#FDF4F2] text-[#C43A28]'
            : 'border-line bg-canvas text-ink enabled:hover:border-accent enabled:hover:text-accent'
=======
        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0 sm:px-3 sm:py-1.5 ${
          active || open
            ? 'border-[#C43A28] bg-[#FDF4F2] text-[#C43A28]'
            : 'border-[#D4D9DF] bg-white text-[#4A515A] hover:border-[#111315] hover:text-[#111315]'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
        }`}
      >
        {isApplying ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <SlidersHorizontal className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">Polish</span>
      </button>

      {open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
<<<<<<< HEAD
            className="player-backdrop fixed inset-0 z-40 bg-black/25"
=======
            className="fixed inset-0 z-40 bg-black/25 sm:hidden"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
          />
          <div
            role="dialog"
            aria-label="Audio polish settings"
<<<<<<< HEAD
            className="player-popover right-3 left-3 z-50 overflow-y-auto rounded-xl border border-line bg-surface p-4 shadow-xl sm:left-auto sm:w-80"
          >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EAEDF0]">
            <div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                Background Music & Polish
              </h3>
              <p className="text-[11px] text-[#68707A]">
                Applies to previews and exports
=======
            className="fixed right-3 bottom-[76px] left-3 z-50 max-h-[calc(100dvh-100px)] overflow-y-auto rounded-xl border border-[#DFE3E8] bg-white p-4 shadow-2xl ring-1 ring-black/5 sm:absolute sm:right-0 sm:bottom-full sm:left-auto sm:mb-2 sm:w-80 sm:max-h-none"
          >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EAEDF0]">
            <div>
              <h3 className="text-xs font-semibold text-[#111315]">
                Background Music & Polish
              </h3>
              <p className="text-[11px] text-[#68707A]">
                Applied cleanly to preview & exports
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close polish settings"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#68707A] hover:bg-[#EEF0F3] hover:text-[#111315]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold text-[#111315]">
                Ambient bed
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {AUDIO_BED_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={settings.bedId === opt.id}
                    onClick={() => onChange({ ...settings, bedId: opt.id })}
                    className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                      settings.bedId === opt.id
                        ? 'border-[#C43A28] bg-[#FDF4F2] text-[#111315]'
                        : 'border-[#DFE3E8] bg-white text-[#4A515A] hover:border-[#111315]'
                    }`}
                  >
                    <span className="block text-[11px] font-semibold">{opt.label}</span>
                    <span className="block truncate text-[10px] text-[#68707A]">
                      {opt.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {settings.bedId !== 'none' && (
              <div className="space-y-2 rounded-lg bg-[#FAFBFD] p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="polish-bed-vol" className="font-medium text-[#4A515A]">
                    Music level
                  </label>
                  <span className="font-mono text-[#111315]">
                    {Math.round(settings.bedVolume * 100)}%
                  </span>
                </div>
                <input
                  id="polish-bed-vol"
                  type="range"
                  min={0.04}
                  max={0.28}
                  step={0.01}
                  value={settings.bedVolume}
                  onChange={(e) =>
                    onChange({ ...settings, bedVolume: Number(e.target.value) })
                  }
                  className="w-full accent-[#C43A28]"
                />
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#4A515A]">
                  <input
                    type="checkbox"
                    checked={settings.autoDuck}
                    onChange={(e) =>
                      onChange({ ...settings, autoDuck: e.target.checked })
                    }
                    className="rounded accent-[#C43A28]"
                  />
                  Auto-duck music under speech
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px]">
                  <label htmlFor="polish-fade-in" className="font-medium text-[#4A515A]">
                    Fade in
                  </label>
                  <span className="font-mono text-[#111315]">{settings.fadeInSec.toFixed(1)}s</span>
                </div>
                <input
                  id="polish-fade-in"
                  type="range"
                  min={0}
                  max={3}
                  step={0.5}
                  value={settings.fadeInSec}
                  onChange={(e) =>
                    onChange({ ...settings, fadeInSec: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-[#C43A28]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px]">
                  <label htmlFor="polish-fade-out" className="font-medium text-[#4A515A]">
                    Fade out
                  </label>
                  <span className="font-mono text-[#111315]">{settings.fadeOutSec.toFixed(1)}s</span>
                </div>
                <input
                  id="polish-fade-out"
                  type="range"
                  min={0}
                  max={4}
                  step={0.5}
                  value={settings.fadeOutSec}
                  onChange={(e) =>
                    onChange({ ...settings, fadeOutSec: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-[#C43A28]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#111315]">
              <input
                type="checkbox"
                checked={settings.normalizeLoudness}
                onChange={(e) =>
                  onChange({ ...settings, normalizeLoudness: e.target.checked })
                }
                className="rounded accent-[#C43A28]"
              />
              Normalize speech loudness (−16 LUFS target)
            </label>

            <div className="flex items-center justify-between gap-2 border-t border-[#EAEDF0] pt-3">
              <button
                type="button"
                onClick={() => onChange(DEFAULT_POLISH_SETTINGS)}
                className="text-[11px] font-medium text-[#68707A] hover:text-[#111315]"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={!active || isApplying}
                onClick={onTogglePreview}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-40 ${
                  previewActive
                    ? 'bg-[#111315] text-white hover:bg-[#333840]'
                    : 'bg-[#C43A28] text-white hover:bg-[#A82E1E]'
                }`}
              >
                {isApplying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                {previewActive ? 'Hearing Polished Mix' : 'Preview Mix'}
              </button>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
}
