import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveAudioState, AudioPolishSettings } from '../types/studio';
import {
  extractWaveformPeaks,
  getWavDurationSeconds,
  triggerFileDownload,
  triggerWavDownload,
} from '../utils/audioUtils';
import {
  DEFAULT_POLISH_SETTINGS,
  applyAudioPolishToWavBlob,
  isPolishActive,
} from '../utils/audioPolish';
import {
  buildDialogueCaptions,
  buildNarrationCaptions,
  formatCaptionsAsSrt,
  formatCaptionsAsVtt,
} from '../utils/captionUtils';
import { encodeWavBlobToMp3 } from '../utils/mp3Encoder';
import { formatTimecode, sanitizeExportFilename } from '../utils/scriptUtils';
import { ExportMenu, type ExportFormat } from './ExportMenu';
import { PolishPopover } from './PolishPopover';

interface AudioDockProps {
  activeAudio: ActiveAudioState | null;
  isGenerating: boolean;
  generatingLabel: string;
  currentTime: number;
  onTimeUpdate: (time: number) => void;
  onDurationResolved: (duration: number) => void;
  seekRequest: { time: number; seq: number } | null;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

export function AudioDock({
  activeAudio,
  isGenerating,
  generatingLabel,
  currentTime,
  onTimeUpdate,
  onDurationResolved,
  seekRequest,
}: AudioDockProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [canvasResizeKey, setCanvasResizeKey] = useState(0);
  const [polishSettings, setPolishSettings] = useState<AudioPolishSettings>(
    DEFAULT_POLISH_SETTINGS
  );
  const [previewPolished, setPreviewPolished] = useState(false);
  const [isApplyingPolish, setIsApplyingPolish] = useState(false);
  const [polishedAudio, setPolishedAudio] = useState<{
    url: string;
    blob: Blob;
  } | null>(null);
  const polishedUrlRef = useRef<string | null>(null);

  const revokePolishedUrl = () => {
    if (polishedUrlRef.current) {
      URL.revokeObjectURL(polishedUrlRef.current);
      polishedUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => revokePolishedUrl();
  }, []);

  // Re-render polished preview whenever activeAudio or settings change while preview is enabled
  useEffect(() => {
    if (!activeAudio || !isPolishActive(polishSettings)) {
      revokePolishedUrl();
      setPolishedAudio(null);
      setPreviewPolished(false);
      return;
    }
    if (!previewPolished) {
      revokePolishedUrl();
      setPolishedAudio(null);
      return;
    }

    let cancelled = false;
    setIsApplyingPolish(true);
    applyAudioPolishToWavBlob(activeAudio.wavBlob, polishSettings)
      .then((blob) => {
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        revokePolishedUrl();
        polishedUrlRef.current = url;
        setPolishedAudio({ url, blob });
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewPolished(false);
          setPolishedAudio(null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsApplyingPolish(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeAudio, polishSettings, previewPolished]);

  const effectiveAudioUrl =
    previewPolished && polishedAudio ? polishedAudio.url : activeAudio?.audioUrl;
  const effectiveWavBlob =
    previewPolished && polishedAudio ? polishedAudio.blob : activeAudio?.wavBlob;

  useEffect(() => {
    setIsPlaying(false);
    setDuration(activeAudio?.durationSeconds ?? 0);
    onTimeUpdate(0);

    if (!activeAudio) {
      setPeaks([]);
      return;
    }

    let cancelled = false;
    const blobForPeaks =
      previewPolished && polishedAudio ? polishedAudio.blob : activeAudio.wavBlob;
    extractWaveformPeaks(blobForPeaks, 92)
      .then((res) => {
        if (cancelled) return;
        setPeaks(res.peaks);
        if (res.durationSeconds > 0) {
          setDuration(res.durationSeconds);
          onDurationResolved(res.durationSeconds);
        }
      })
      .catch(() => {
        if (!cancelled) setPeaks([]);
      });

    return () => {
      cancelled = true;
    };
  }, [activeAudio, previewPolished, polishedAudio]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate, activeAudio]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !seekRequest || !activeAudio) return;
    if (audio.readyState >= 1) {
      const targetDur = duration > 0 ? duration : audio.duration || 9999;
      const clamped = Math.max(0, Math.min(targetDur, seekRequest.time));
      audio.currentTime = clamped;
      onTimeUpdate(clamped);
      pendingSeekRef.current = null;
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    } else {
      pendingSeekRef.current = Math.max(0, seekRequest.time);
    }
  }, [seekRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    let lastWidth = 0;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = Math.round(entries[0]?.contentRect.width ?? 0);
      if (nextWidth === lastWidth) return;
      lastWidth = nextWidth;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setCanvasResizeKey((k) => k + 1);
      });
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // Draw crisp vertical waveform bars on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(100, Math.floor(rect.width));
    const height = Math.max(24, Math.floor(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bars =
      peaks.length > 0
        ? peaks
        : Array.from({ length: 64 }, (_, i) =>
            0.16 + 0.14 * Math.abs(Math.sin(i * 0.45))
          );

    const gap = 2;
    const barWidth = Math.max(2, (width - gap * (bars.length - 1)) / bars.length);
    const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

    bars.forEach((amp, i) => {
      const x = i * (barWidth + gap);
      const barH = Math.max(3, amp * (height - 4));
      const y = (height - barH) / 2;
      const ratio = i / Math.max(1, bars.length - 1);

      if (!activeAudio) {
        ctx.fillStyle = '#DFE3E8';
      } else if (ratio <= progress) {
        ctx.fillStyle = '#C43A28';
      } else {
        ctx.fillStyle = '#CBD2D9';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, 1.5);
      ctx.fill();
    });
  }, [peaks, currentTime, duration, activeAudio, canvasResizeKey]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !activeAudio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const skipBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio || !activeAudio) return;
    const next = Math.max(0, Math.min(duration, audio.currentTime + delta));
    audio.currentTime = next;
    onTimeUpdate(next);
  };

  const cycleRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(next);
  };

  const handleScrubClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !activeAudio || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const target = ratio * duration;
    audio.currentTime = target;
    onTimeUpdate(target);
  };

  const canExportCaptions = Boolean(
    activeAudio &&
      ((activeAudio.mode === 'podcast' &&
        activeAudio.turnsSnapshot &&
        activeAudio.turnsSnapshot.some((t) => t.text.trim().length > 0)) ||
        (activeAudio.mode === 'narrator' &&
          activeAudio.sourceSnapshot &&
          activeAudio.sourceSnapshot.trim().length > 0))
  );

  const handleExport = async (format: ExportFormat) => {
    if (!activeAudio) return;

    if (format === 'wav' || format === 'mp3') {
      const baseBlob =
        isPolishActive(polishSettings)
          ? previewPolished && polishedAudio
            ? polishedAudio.blob
            : await applyAudioPolishToWavBlob(activeAudio.wavBlob, polishSettings)
          : activeAudio.wavBlob;
      if (format === 'wav') {
        triggerWavDownload(baseBlob, sanitizeExportFilename(activeAudio.title, 'wav'));
        return;
      }
      const mp3Blob = await encodeWavBlobToMp3(baseBlob, 128);
      triggerFileDownload(mp3Blob, sanitizeExportFilename(activeAudio.title, 'mp3'));
      return;
    }

    const resolvedDuration =
      duration > 0
        ? duration
        : activeAudio.durationSeconds > 0
        ? activeAudio.durationSeconds
        : await getWavDurationSeconds(activeAudio.wavBlob);

    if (resolvedDuration <= 0) {
      throw new Error('Audio duration is not ready yet. Press play once or try again.');
    }

    const cues =
      activeAudio.mode === 'podcast' &&
      activeAudio.turnsSnapshot &&
      activeAudio.hostsSnapshot
        ? buildDialogueCaptions(
            activeAudio.turnsSnapshot,
            activeAudio.hostsSnapshot,
            resolvedDuration
          )
        : buildNarrationCaptions(activeAudio.sourceSnapshot ?? '', resolvedDuration);

    if (cues.length === 0) {
      throw new Error('No spoken script is attached to this audio clip.');
    }

    const content =
      format === 'srt' ? formatCaptionsAsSrt(cues) : formatCaptionsAsVtt(cues);
    const mime =
      format === 'srt' ? 'application/x-subrip;charset=utf-8' : 'text/vtt;charset=utf-8';
    triggerFileDownload(
      new Blob([content], { type: mime }),
      sanitizeExportFilename(activeAudio.title, format)
    );
  };

  return (
    <footer
      aria-label="Audio player"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#DFE3E8] bg-white/95 backdrop-blur-md"
    >
      {activeAudio && (
        <audio
          ref={audioRef}
          src={effectiveAudioUrl}
          muted={isMuted}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setDuration(d);
              onDurationResolved(d);
              if (pendingSeekRef.current !== null) {
                const clamped = Math.max(0, Math.min(d, pendingSeekRef.current));
                e.currentTarget.currentTime = clamped;
                onTimeUpdate(clamped);
                pendingSeekRef.current = null;
                e.currentTarget.play().catch(() => {});
              }
            }
          }}
          onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
        />
      )}

      <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] sm:gap-5 sm:px-6 sm:pt-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] lg:px-8 2xl:max-w-[1440px]">
        {/* Track summary */}
        <div className="hidden w-64 shrink-0 lg:block xl:w-80">
          {isGenerating ? (
            <div className="flex items-center gap-2 text-sm font-medium text-[#111315]">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#C43A28]" />
              <span className="truncate">{generatingLabel}</span>
            </div>
          ) : activeAudio ? (
            <>
              <p
                title={activeAudio.title}
                className="truncate text-sm font-semibold text-[#111315]"
              >
                {activeAudio.title}
              </p>
              <p
                title={activeAudio.subtitle}
                className="truncate text-xs text-[#68707A]"
              >
                {activeAudio.subtitle}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-[#4A515A]">Ready to speak</p>
              <p className="text-xs text-[#68707A]">Generate speech to play</p>
            </>
          )}
        </div>

        {/* Transport buttons */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => skipBy(-15)}
            disabled={!activeAudio}
            aria-label="Skip back 15 seconds"
            className="hidden h-9 w-9 items-center justify-center rounded-full text-[#4A515A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315] disabled:cursor-not-allowed disabled:opacity-35 sm:flex"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={!activeAudio || isGenerating}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111315] text-white transition-colors hover:bg-[#C43A28] disabled:cursor-not-allowed disabled:bg-[#CFD5DC] disabled:text-[#68707A]"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => skipBy(15)}
            disabled={!activeAudio}
            aria-label="Skip forward 15 seconds"
            className="hidden h-9 w-9 items-center justify-center rounded-full text-[#4A515A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315] disabled:cursor-not-allowed disabled:opacity-35 sm:flex"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>

        {/* Waveform & timecode */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="font-mono tabular-nums shrink-0 text-xs text-[#4A515A]">
            {formatTimecode(currentTime)}
          </span>

          <div className="relative min-w-0 flex-1">
            <canvas
              ref={canvasRef}
              data-testid="waveform-canvas"
              onClick={handleScrubClick}
              className={`h-8 w-full ${activeAudio ? 'cursor-pointer' : 'cursor-default'}`}
            />
            <input
              type="range"
              aria-label="Seek audio position"
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              disabled={!activeAudio || duration <= 0}
              onChange={(e) => {
                const target = Number(e.target.value);
                if (audioRef.current) {
                  audioRef.current.currentTime = target;
                }
                onTimeUpdate(target);
              }}
              className="sr-only"
            />
          </div>

          <span className="font-mono tabular-nums shrink-0 text-xs text-[#68707A]">
            {formatTimecode(duration)}
          </span>
        </div>

        {/* Speed, mute, download */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={cycleRate}
            aria-label={`Playback speed ${playbackRate}x. Click to change`}
            className="font-mono tabular-nums flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-[#4A515A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315] sm:min-h-0 sm:min-w-0"
          >
            {playbackRate}×
          </button>

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-[#4A515A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315] sm:flex"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <PolishPopover
            disabled={!activeAudio || isGenerating}
            settings={polishSettings}
            isApplying={isApplyingPolish}
            previewActive={previewPolished && Boolean(polishedAudio)}
            onChange={(next) => {
              setPolishSettings(next);
              if (!isPolishActive(next)) setPreviewPolished(false);
            }}
            onTogglePreview={() => {
              if (!isPolishActive(polishSettings)) return;
              setPreviewPolished((prev) => !prev);
            }}
          />

          <ExportMenu
            disabled={!activeAudio}
            wavSizeBytes={effectiveWavBlob?.size ?? null}
            canExportCaptions={canExportCaptions}
            placement="top"
            buttonLabel="Export"
            ariaLabel="Export audio and captions"
            onExport={handleExport}
          />
        </div>
      </div>
    </footer>
  );
}
