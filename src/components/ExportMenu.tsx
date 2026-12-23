import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileAudio,
  FileText,
  Loader2,
  Subtitles,
} from 'lucide-react';
import { formatFileSize } from '../utils/captionUtils';

export type ExportFormat = 'wav' | 'mp3' | 'srt' | 'vtt';

interface ExportMenuProps {
  disabled?: boolean;
  wavSizeBytes?: number | null;
  canExportCaptions: boolean;
  placement?: 'top' | 'bottom';
  buttonLabel?: string;
  compactIconOnly?: boolean;
<<<<<<< HEAD
  player?: boolean;
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  ariaLabel?: string;
  onExport: (format: ExportFormat) => Promise<void> | void;
}

export function ExportMenu({
  disabled = false,
  wavSizeBytes = null,
  canExportCaptions,
  placement = 'top',
  buttonLabel = 'Export',
  compactIconOnly = false,
<<<<<<< HEAD
  player = false,
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  ariaLabel = 'Export audio and captions',
  onExport,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [busyFormat, setBusyFormat] = useState<ExportFormat | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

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

  const handleSelect = async (format: ExportFormat) => {
    if (busyFormat) return;
    setErrorMessage(null);
    setBusyFormat(format);
    try {
      await onExport(format);
      setOpen(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : `Could not export ${format.toUpperCase()}.`
      );
    } finally {
      setBusyFormat(null);
    }
  };

  const wavMeta = wavSizeBytes ? formatFileSize(wavSizeBytes) : null;

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setErrorMessage(null);
          setOpen((prev) => !prev);
        }}
<<<<<<< HEAD
        className={`flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          player
            ? 'size-10 border-accent bg-accent text-[13px] text-white enabled:hover:bg-accent-hover disabled:border-line disabled:bg-canvas disabled:text-ink-secondary sm:w-auto sm:px-3'
            : `bg-surface text-xs text-ink ${open ? 'border-accent text-accent' : 'border-line hover:border-ink'} ${compactIconOnly ? 'size-10 sm:h-9 sm:w-auto sm:px-2.5' : 'min-h-10 px-3'}`
        }`}
      >
        {busyFormat ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
=======
        className={`flex items-center justify-center gap-1.5 rounded-lg border bg-white text-xs font-semibold text-[#111315] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
          open
            ? 'border-[#C43A28] bg-[#FDF2F0] text-[#C43A28]'
            : 'border-[#D4D9DF] hover:border-[#111315]'
        } ${
          compactIconOnly
            ? 'h-10 w-10 sm:h-9 sm:w-auto sm:px-2.5'
            : 'min-h-[40px] min-w-[40px] px-2.5 py-2 sm:min-h-0 sm:min-w-0 sm:px-3'
        }`}
      >
        {busyFormat ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C43A28]" />
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
        ) : (
          <Download className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className="hidden whitespace-nowrap sm:inline">{buttonLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`hidden h-3 w-3 shrink-0 transition-transform sm:inline ${
            open && placement === 'top' ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Export format options"
<<<<<<< HEAD
          className={`z-50 w-[264px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-line bg-surface py-1.5 shadow-xl ${
            player
              ? 'player-popover right-3'
              : `absolute right-0 ${placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'}`
=======
          className={`absolute right-0 z-50 w-[264px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#D4D9DF] bg-white py-1.5 shadow-xl ${
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
          }`}
        >
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-[#68707A] uppercase">
            Audio
          </p>

          <button
            type="button"
            role="menuitem"
            disabled={busyFormat !== null}
            onClick={() => handleSelect('wav')}
            className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[#F6F7F8] disabled:opacity-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#4A515A]">
              {busyFormat === 'wav' ? (
<<<<<<< HEAD
                <Loader2 className="h-4 w-4 animate-spin" />
=======
                <Loader2 className="h-4 w-4 animate-spin text-[#C43A28]" />
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
              ) : (
                <FileAudio className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[#111315]">
                <span>WAV audio</span>
                {wavMeta && (
                  <span className="font-mono text-[10px] font-normal text-[#68707A]">
                    {wavMeta}
                  </span>
                )}
              </span>
              <span className="block text-[11px] text-[#68707A]">
                Uncompressed studio master
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={busyFormat !== null}
            onClick={() => handleSelect('mp3')}
            className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[#F6F7F8] disabled:opacity-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F0] text-[#C43A28]">
              {busyFormat === 'mp3' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileAudio className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[#111315]">
                <span>MP3 audio</span>
                <span className="font-mono text-[10px] font-normal text-[#68707A]">
                  128 kbps
                </span>
              </span>
              <span className="block text-[11px] text-[#68707A]">
                {busyFormat === 'mp3'
                  ? 'Encoding MP3 in browser...'
                  : 'Compact file for sharing'}
              </span>
            </span>
          </button>

          {canExportCaptions && (
            <>
              <div className="my-1.5 border-t border-[#EAEDF0]" />
              <p className="px-3 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-[#68707A] uppercase">
                Timed Captions
              </p>

              <button
                type="button"
                role="menuitem"
                disabled={busyFormat !== null}
                onClick={() => handleSelect('srt')}
                className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[#F6F7F8] disabled:opacity-50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#4A515A]">
                  <Subtitles className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#111315]">
                    SRT subtitles
                  </span>
                  <span className="block text-[11px] text-[#68707A]">
                    For video editors &amp; social posts
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={busyFormat !== null}
                onClick={() => handleSelect('vtt')}
                className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[#F6F7F8] disabled:opacity-50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#4A515A]">
                  <FileText className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#111315]">
                    WebVTT captions
                  </span>
                  <span className="block text-[11px] text-[#68707A]">
                    For web players &amp; YouTube
                  </span>
                </span>
              </button>
            </>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="mx-3 mt-1.5 rounded-md border border-[#F2C6C0] bg-[#FDF2F0] px-2.5 py-1.5 text-[11px] leading-snug text-[#8F2416]"
            >
              {errorMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
