import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import {
  MAX_PAUSE_SECONDS,
  MIN_PAUSE_SECONDS,
  PAUSE_PRESETS,
  clampPauseSeconds,
  formatPauseSeconds,
  formatPauseToken,
} from '../utils/pronunciationUtils';

interface PausePickerButtonProps {
  onInsertPause: (token: string) => void;
  title?: string;
  compact?: boolean;
}

export function PausePickerButton({
  onInsertPause,
  title = 'Insert a timed silence pause at cursor',
  compact = false,
}: PausePickerButtonProps) {
  const [open, setOpen] = useState(false);
  const [customValue, setCustomValue] = useState('1.2');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleInsert = (seconds: number) => {
    onInsertPause(formatPauseToken(seconds));
    setOpen(false);
  };

  const handleCustomSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = Number.parseFloat(customValue);
    handleInsert(clampPauseSeconds(Number.isFinite(parsed) ? parsed : 1));
  };

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        type="button"
        title={title}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={`font-mono inline-flex items-center gap-1 whitespace-nowrap rounded-md border transition-colors ${
          compact ? 'min-h-[36px] px-2.5 py-1 text-[11px] sm:min-h-0' : 'min-h-[40px] px-3 py-1 text-xs sm:min-h-0 sm:px-2.5'
        } ${
          open
            ? 'border-[#C43A28] bg-[#FDF2F0] text-[#C43A28]'
            : 'border-[#DFE3E8] bg-white text-[#4A515A] hover:border-[#C43A28] hover:text-[#C43A28]'
        }`}
      >
        <Clock className="h-3 w-3 shrink-0" />
        + Pause
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Insert custom pause"
          className="absolute bottom-full left-0 z-30 mb-2 w-[236px] rounded-xl border border-[#D4D9DF] bg-white p-3 shadow-lg"
        >
          <p className="mb-2 text-[11px] font-semibold text-[#111315]">
            Insert silence at cursor
          </p>

          <div className="grid grid-cols-4 gap-1.5">
            {PAUSE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleInsert(preset)}
                className="font-mono min-h-[34px] rounded-md border border-[#DFE3E8] bg-[#F8F9FB] px-1 text-[11px] font-medium text-[#111315] transition-colors hover:border-[#C43A28] hover:bg-[#FDF2F0] hover:text-[#C43A28]"
              >
                {formatPauseSeconds(preset)}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomSubmit} className="mt-2.5 flex items-center gap-1.5">
            <label htmlFor="custom-pause-seconds" className="sr-only">
              Custom pause seconds
            </label>
            <div className="relative flex-1">
              <input
                ref={inputRef}
                id="custom-pause-seconds"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={MIN_PAUSE_SECONDS}
                max={MAX_PAUSE_SECONDS}
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                className="font-mono w-full rounded-md border border-[#D4D9DF] bg-white py-1.5 pr-6 pl-2 text-xs text-[#111315] focus:border-[#C43A28] focus:outline-none"
              />
              <span
                aria-hidden="true"
                className="font-mono pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] text-[#68707A]"
              >
                s
              </span>
            </div>
            <button
              type="submit"
              className="min-h-[32px] whitespace-nowrap rounded-md bg-[#111315] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2A2F36]"
            >
              Insert
            </button>
          </form>

          <p className="mt-2 text-[10px] leading-snug text-[#68707A]">
            {MIN_PAUSE_SECONDS}s – {MAX_PAUSE_SECONDS}s · Exact silence in Text to Speech
          </p>
        </div>
      )}
    </div>
  );
}
