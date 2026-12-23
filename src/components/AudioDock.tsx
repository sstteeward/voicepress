import {loadData,type Clip} from '../utils/production';
import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Headphones,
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
  clipCaptions,buildDialogueCaptions,
  buildNarrationCaptions,
  formatCaptionsAsSrt,
  formatCaptionsAsVtt,
} from '../utils/captionUtils';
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
  }, [activeAudio?.wavBlob, polishSettings, previewPolished]);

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

    setPeaks([]);
    let cancelled = false;
    const blobForPeaks =
      previewPolished && polishedAudio ? polishedAudio.blob : activeAudio.wavBlob;
    extractWaveformPeaks(blobForPeaks, 256)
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
  }, [effectiveWavBlob]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.defaultPlaybackRate = playbackRate;
    audio.playbackRate = playbackRate;
  }, [playbackRate, effectiveAudioUrl]);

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
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(24, Math.floor(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Fit the full recording to the available width, including on narrow screens.
    const count = Math.max(1, Math.min(256, Math.floor(width / 5)));
    const pitch = width / count;
    const barWidth = Math.min(4, pitch * 0.62);
    const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
    for (let i = 0; i < count; i++) {
      const start = Math.floor(i * peaks.length / count);
      const end = Math.floor((i + 1) * peaks.length / count);
      let amplitude = 0;
      for (let j = start; j < end; j++) amplitude = Math.max(amplitude, peaks[j]);
      if (!activeAudio) {
        amplitude = 0.12 + 0.34 * Math.abs(Math.sin(i * 0.48) * Math.cos(i * 0.13));
      }
      const barHeight = Math.max(3, amplitude * (height - 6));
      const x = i * pitch + (pitch - barWidth) / 2;
      ctx.fillStyle = !activeAudio ? '#D8DDE3' : (i + 0.5) / count <= progress ? '#C43A28' : '#B9C1CB';
      ctx.beginPath();
      ctx.roundRect(x, (height - barHeight) / 2, barWidth, barHeight, barWidth / 2);
      ctx.fill();
    }
    if (activeAudio && duration > 0) {
      ctx.fillStyle = '#C43A28';
      ctx.fillRect(Math.round(progress * (width - 2)), 1, 2, height - 2);
    }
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
      const mp3Blob = await (await import('../utils/mp3Encoder')).encodeWavBlobToMp3(baseBlob, 128);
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

    const cuts=activeAudio.takeId?await loadData<Clip[]>('edit:'+activeAudio.episodeId+':'+activeAudio.takeId+':cuts',[]):[];
    const cues = cuts.length?clipCaptions(cuts,activeAudio.mode==='podcast'?activeAudio.hostsSnapshot:undefined):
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
    <section
      aria-label="Audio player"
      className="sticky bottom-0 z-40 border-t border-line bg-surface shadow-[0_-4px_18px_rgba(17,19,21,0.045)]"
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

      <div className="mx-auto grid max-w-[1280px] grid-cols-[auto_1fr] items-center gap-y-1 px-3 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] min-[360px]:px-4 sm:px-6 md:flex md:gap-3 md:py-4 md:pb-[max(1rem,env(safe-area-inset-bottom,0px))] lg:px-8 xl:gap-5 2xl:max-w-[1440px]">
        <div role="status" className="hidden min-w-0 shrink-0 items-center gap-3 lg:flex lg:w-48 xl:w-64">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent">
            {activeAudio ? <AudioLines aria-hidden="true" className="size-5" /> : <Headphones aria-hidden="true" className="size-5" />}
          </span>
          <div className="min-w-0">
            <p title={activeAudio?.title} className="truncate font-display text-lg leading-6 font-semibold tracking-tight text-ink">
              {isGenerating ? 'Generating audio' : activeAudio?.title || 'Ready to speak'}
            </p>
            <p title={activeAudio?.subtitle} className="truncate text-xs leading-5 text-ink-secondary">
              {isGenerating ? generatingLabel : activeAudio?.subtitle || 'Generate audio to preview'}
            </p>
          </div>
        </div>

        <div className="row-start-2 flex shrink-0 items-center min-[360px]:gap-1 sm:gap-2 md:gap-0 xl:gap-1">
          <button
            type="button"
            onClick={() => skipBy(-15)}
            disabled={!activeAudio}
            aria-label="Skip back 15 seconds"
            title="Back 15 seconds"
            className="relative grid size-10 place-items-center rounded-full text-ink-secondary transition-colors enabled:hover:bg-canvas enabled:hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw aria-hidden="true" className="size-6" strokeWidth={1.6} />
            <span aria-hidden="true" className="absolute text-[9px] font-bold">15</span>
          </button>
          <button
            type="button"
            onClick={togglePlay}
            disabled={!activeAudio || isGenerating}
            aria-label={isGenerating ? generatingLabel : isPlaying ? 'Pause audio' : 'Play audio'}
            className="grid size-11 place-items-center rounded-full bg-accent text-white transition-colors enabled:hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
          >
            {isGenerating ? (
              <Loader2 className="size-5 animate-spin text-accent" />
            ) : isPlaying ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="ml-0.5 size-4 fill-current" />
            )}
          </button>
          <button
            type="button"
            onClick={() => skipBy(15)}
            disabled={!activeAudio}
            aria-label="Skip forward 15 seconds"
            title="Forward 15 seconds"
            className="relative grid size-10 place-items-center rounded-full text-ink-secondary transition-colors enabled:hover:bg-canvas enabled:hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCw aria-hidden="true" className="size-6" strokeWidth={1.6} />
            <span aria-hidden="true" className="absolute text-[9px] font-bold">15</span>
          </button>
        </div>

        <div className="col-span-2 row-start-1 flex min-w-0 flex-1 items-center gap-2 xl:gap-3">
          <span role="status" className="max-w-[34%] truncate text-xs font-semibold text-ink md:sr-only lg:hidden">
            {isGenerating ? generatingLabel : activeAudio?.title || 'Ready to speak'}
          </span>
          <span className="shrink-0 font-mono text-xs text-ink-secondary tabular-nums">
            {formatTimecode(currentTime)}
          </span>
          <div className="relative min-w-0 flex-1 rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
            <canvas ref={canvasRef} aria-hidden="true" data-testid="waveform-canvas" className="block h-10 w-full" />
            <input
              type="range"
              aria-label="Seek audio position"
              aria-valuetext={`${formatTimecode(currentTime)} of ${formatTimecode(duration)}`}
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              disabled={!activeAudio || duration <= 0}
              onChange={(e) => {
                const target = Number(e.target.value);
                if (audioRef.current) audioRef.current.currentTime = target;
                onTimeUpdate(target);
              }}
              className="player-seek absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-default"
            />
          </div>
          <span className="shrink-0 font-mono text-xs text-ink-secondary tabular-nums">
            {formatTimecode(duration)}
          </span>
        </div>

        <div className="row-start-2 flex shrink-0 items-center justify-end gap-1 sm:gap-2">
          <button
            type="button"
            onClick={cycleRate}
            aria-label={`Playback speed ${playbackRate}×. Click to change`}
            title="Change playback speed"
            className="h-10 w-11 min-[360px]:w-12 rounded-lg border border-line bg-canvas font-mono text-xs font-semibold text-ink tabular-nums transition-colors hover:border-accent hover:text-accent"
          >
            {playbackRate}×
          </button>
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="grid size-10 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-canvas hover:text-accent"
          >
            {isMuted ? <VolumeX className="size-[18px] text-accent" /> : <Volume2 className="size-[18px]" />}
          </button>
          <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-line xl:block" />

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
            player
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
    </section>
  );
}
