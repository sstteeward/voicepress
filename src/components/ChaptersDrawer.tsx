import { useState,useEffect,useRef } from 'react';
import {
  Check,
  Copy,
  Download,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { ChapterItem } from '../types/studio';
import {
  buildChapterMarkers,
  formatChapterMarkersTxt,
  formatChapterMarkersVtt,
} from '../utils/chapterUtils';
import { countWords, estimateDurationSeconds, formatTimecode } from '../utils/scriptUtils';
import { triggerFileDownload } from '../utils/audioUtils';

interface ChaptersDrawerProps {
  open: boolean;
  onClose: () => void;
  chapters: ChapterItem[];
  onChaptersChange: (chapters: ChapterItem[]) => void;
  onAutoSplitFromScript: () => void;
  hasSourceScript: boolean;
  gapSeconds: number;
  onGapSecondsChange: (gap: number) => void;
  isQueueRunning: boolean;
  onStartQueue: () => void;
  onStopQueue: () => void;
  onRetryChapter: (chapterId: string) => void;
  chapterAudioReadyIds: Set<string>;
  onDownloadChapter: (chapter: ChapterItem) => void;
  onDownloadCombined: () => void;
}

export function ChaptersDrawer({
  open,
  onClose,
  chapters,
  onChaptersChange,
  onAutoSplitFromScript,
  hasSourceScript,
  gapSeconds,
  onGapSecondsChange,
  isQueueRunning,
  onStartQueue,
  onStopQueue,
  onRetryChapter,
  chapterAudioReadyIds,
  onDownloadChapter,
  onDownloadCombined,
}: ChaptersDrawerProps) {
  const [copiedMarkers, setCopiedMarkers] = useState(false);

  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=ref.current;
    if(open)element?.showModal();
    return()=>element?.close();
  },[open]);
  if (!open) return null;

  const markers = buildChapterMarkers(chapters, gapSeconds);
  const doneCount = chapters.filter((c) => chapterAudioReadyIds.has(c.id)).length;

  const updateChapter = (id: string, patch: Partial<ChapterItem>) => {
    onChaptersChange(
      chapters.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const addBlankChapter = () => {
    onChaptersChange([
      ...chapters,
      {
        id: `ch-${Date.now().toString(36)}`,
        title: `Chapter ${chapters.length + 1}`,
        text: '',
        status: 'idle',
      },
    ]);
  };

  const removeChapter = (id: string) => {
    onChaptersChange(chapters.filter((c) => c.id !== id));
  };

  const handleCopyMarkers = async () => {
    const txt = formatChapterMarkersTxt(markers);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedMarkers(true);
      window.setTimeout(() => setCopiedMarkers(false), 1800);
    } catch {
      // Fallback file download if clipboard is blocked
      triggerFileDownload(
        new Blob([txt], { type: 'text/plain;charset=utf-8' }),
        'chapter-markers.txt'
      );
    }
  };

  const handleDownloadVtt = () => {
    const vtt = formatChapterMarkersVtt(markers);
    triggerFileDownload(
      new Blob([vtt], { type: 'text/vtt;charset=utf-8' }),
      'chapters.vtt'
    );
  };

  return (
    <dialog ref={ref} onCancel={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Chapters and batch queue"
      className="fixed inset-0 z-50 flex h-dvh max-h-none w-full max-w-none justify-end bg-transparent text-ink backdrop:bg-black/35"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAEDF0] px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#C43A28]" />
            <div>
              <h2 className="text-base font-semibold text-[#111315]">
                Chapters & Batch Queue
              </h2>
              <p className="text-xs text-[#68707A]">
                Split long scripts, render chapters sequentially, and export markers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chapters drawer"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#68707A] hover:bg-[#EEF0F3] hover:text-[#111315]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDF0] bg-[#FAFBFD] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasSourceScript || isQueueRunning}
              onClick={onAutoSplitFromScript}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4D9DF] bg-white px-3 text-xs font-semibold text-[#111315] hover:border-[#111315] disabled:opacity-40"
            >
              Auto-split script
            </button>
            <button
              type="button"
              disabled={isQueueRunning}
              onClick={addBlankChapter}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D4D9DF] bg-white px-2.5 text-xs font-medium text-[#4A515A] hover:border-[#111315] hover:text-[#111315] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add chapter
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-[11px] text-[#68707A]">
            Gap:
            <select
              aria-label="Silence gap between chapters"
              value={gapSeconds}
              disabled={isQueueRunning}
              onChange={(e) => onGapSecondsChange(Number(e.target.value))}
              className="rounded-md border border-[#D4D9DF] bg-white px-2 py-1 text-xs text-[#111315]"
            >
              <option value={0}>0s</option>
              <option value={0.5}>0.5s</option>
              <option value={1}>1.0s</option>
              <option value={1.5}>1.5s</option>
              <option value={2}>2.0s</option>
            </select>
          </label>
        </div>

        {/* Chapters list */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {chapters.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D9DF] bg-[#FAFBFD] p-8 text-center">
              <Layers className="mx-auto h-6 w-6 text-[#8A929B]" />
              <p className="mt-2 text-sm font-medium text-[#111315]">
                No chapters queued yet
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[#68707A]">
                Use headings (<code className="font-mono">#</code> / <code className="font-mono">##</code>) or <code className="font-mono">---</code> dividers in your script, then click <strong>Auto-split script</strong>.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {chapters.map((chapter, idx) => {
                const words = countWords(chapter.text);
                const estSec =
                  chapter.durationSeconds && chapter.durationSeconds > 0
                    ? chapter.durationSeconds
                    : estimateDurationSeconds(words);
                const isReady = chapterAudioReadyIds.has(chapter.id);

                return (
                  <li
                    key={chapter.id}
                    className="rounded-xl border border-[#DFE3E8] bg-white p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#68707A]">
                        {formatTimecode(markers[idx]?.startSec ?? 0)}
                      </span>
                      <input
                        type="text"
                        aria-label={`Chapter ${idx + 1} title`}
                        value={chapter.title}
                        disabled={isQueueRunning}
                        onChange={(e) =>
                          updateChapter(chapter.id, { title: e.target.value })
                        }
                        className="min-w-0 flex-1 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-semibold text-[#111315] hover:border-[#D4D9DF] focus:border-[#C43A28] focus:outline-none"
                      />

                      <span className="shrink-0 text-[10px] font-semibold">
                        {chapter.status === 'generating' && (
                          <span className="inline-flex items-center gap-1 text-[#C43A28]">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Rendering
                          </span>
                        )}
                        {chapter.status === 'queued' && (
                          <span className="text-[#68707A]">Queued</span>
                        )}
                        {chapter.status === 'done' && isReady && (
                          <span className="inline-flex items-center gap-0.5 text-[#16794B]">
                            <Check className="h-3 w-3" />
                            Ready
                          </span>
                        )}
                        {chapter.status === 'error' && (
                          <span className="text-[#B91C1C]">Failed</span>
                        )}
                      </span>

                      {isReady && (
                        <button
                          type="button"
                          onClick={() => onDownloadChapter(chapter)}
                          aria-label={`Download ${chapter.title} WAV`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#4A515A] hover:bg-[#EEF0F3] hover:text-[#111315]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {chapter.status === 'error' && !isQueueRunning && (
                        <button
                          type="button"
                          onClick={() => onRetryChapter(chapter.id)}
                          aria-label={`Retry ${chapter.title}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#C43A28] hover:bg-[#FDF2F0]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isQueueRunning}
                        onClick={() => removeChapter(chapter.id)}
                        aria-label={`Remove ${chapter.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#68707A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <textarea
                      aria-label={`Chapter ${idx + 1} script`}
                      rows={3}
                      value={chapter.text}
                      disabled={isQueueRunning}
                      onChange={(e) =>
                        updateChapter(chapter.id, { text: e.target.value,status:'idle',error:undefined,durationSeconds:undefined })
                      }
                      className="mt-2 w-full resize-y rounded-lg border border-[#EAEDF0] bg-[#FAFBFD] px-2.5 py-2 text-xs leading-relaxed text-[#4A515A] focus:border-[#C43A28] focus:bg-white focus:outline-none"
                    />
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#68707A]">
                      <span>
                        {words} words · ~{formatTimecode(estSec)}
                      </span>
                      {chapter.error && (
                        <span className="truncate text-[#B91C1C]">{chapter.error}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEDF0] bg-white px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={chapters.length === 0}
              onClick={handleCopyMarkers}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4D9DF] px-3 text-xs font-medium text-[#4A515A] hover:border-[#111315] hover:text-[#111315] disabled:opacity-40"
            >
              {copiedMarkers ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#16794B]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy markers
                </>
              )}
            </button>
            <button
              type="button"
              disabled={chapters.length === 0}
              onClick={handleDownloadVtt}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4D9DF] px-3 text-xs font-medium text-[#4A515A] hover:border-[#111315] hover:text-[#111315] disabled:opacity-40"
            >
              Markers VTT
            </button>
            {doneCount > 0 && (
              <button
                type="button"
                disabled={isQueueRunning}
                onClick={onDownloadCombined}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#111315] px-3 text-xs font-semibold text-[#111315] hover:bg-[#111315] hover:text-white disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Combined ({doneCount})
              </button>
            )}
          </div>

          {isQueueRunning ? (
            <button
              type="button"
              onClick={onStopQueue}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#111315] px-4 text-xs font-semibold text-white hover:bg-[#333840]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Queue
            </button>
          ) : (
            <button
              type="button"
              disabled={!chapters.some(c=>c.text.trim()&&!chapterAudioReadyIds.has(c.id))}
              onClick={onStartQueue}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C43A28] px-4 text-xs font-semibold text-white hover:bg-[#A82E1E] disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {doneCount>0&&doneCount<chapters.length?'Resume queue':'Generate All'}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
