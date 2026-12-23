import { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Play, Star, Trash2 } from 'lucide-react';
import type { AudioTakeRecord } from '../types/studio';
import { formatTimecode } from '../utils/scriptUtils';
import {
  MAX_TAKES_PER_EPISODE,
  formatTakeTimestamp,
  resolveComparePair,
} from '../utils/takeUtils';

interface TakeHistoryPanelProps {
  takes: AudioTakeRecord[];
  activeTakeId: string | null;
  onSelectTake: (take: AudioTakeRecord, keepPosition?: boolean) => void;
  onSetMasterTake: (takeId: string) => void;
  onDeleteTake: (takeId: string) => void;
}

export function TakeHistoryPanel({
  takes,
  activeTakeId,
  onSelectTake,
  onSetMasterTake,
  onDeleteTake,
}: TakeHistoryPanelProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [slotAId, setSlotAId] = useState<string | null>(null);
  const [slotBId, setSlotBId] = useState<string | null>(null);

  const [takeA, takeB] = resolveComparePair(takes, slotAId, slotBId);

  useEffect(() => {
    if (takes.length < 2 && compareOpen) {
      setCompareOpen(false);
    }
  }, [takes.length, compareOpen]);

  if (takes.length === 0) return null;

  const shortVoice = (summary: string) => summary.split('·')[0].trim();

  return (
    <section
      aria-label="Take history and A/B comparison"
      className="rounded-2xl border border-[#DFE3E8] bg-white p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-[#111315]">
            Takes ({takes.length})
          </h2>
          <p className="text-[11px] text-[#68707A]">
            Last {MAX_TAKES_PER_EPISODE} renders saved locally
          </p>
        </div>

        {takes.length >= 2 && (
          <button
            type="button"
            aria-pressed={compareOpen}
            onClick={() => setCompareOpen((prev) => !prev)}
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
              compareOpen
                ? 'border-[#C43A28] bg-[#FDF2F0] text-[#C43A28]'
                : 'border-[#DFE3E8] bg-white text-[#4A515A] hover:border-[#111315] hover:text-[#111315]'
            }`}
          >
            <ArrowLeftRight className="h-3 w-3" />
            Compare A/B
          </button>
        )}
      </div>

      {/* Seamless A/B Comparison Switch */}
      {compareOpen && takeA && takeB && (
        <div className="mt-3 rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] p-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { key: 'A', take: takeA },
                { key: 'B', take: takeB },
              ] as const
            ).map(({ key, take }) => {
              const isActive = activeTakeId === take.id;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectTake(take, true)}
                  className={`flex min-h-[46px] flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                    isActive
                      ? 'border-[#C43A28] bg-white text-[#111315] shadow-xs'
                      : 'border-transparent bg-[#ECEFF3] text-[#4A515A] hover:text-[#111315]'
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-1 text-[11px] font-semibold">
                    <span>
                      {key} · Take {take.takeNumber}
                    </span>
                    <span className="font-mono text-[10px] font-normal text-[#68707A]">
                      {take.durationSeconds > 0 ? formatTimecode(take.durationSeconds) : '--:--'}
                    </span>
                  </span>
                  <span className="w-full truncate text-[10px] text-[#68707A]">
                    {shortVoice(take.voiceSummary)}
                  </span>
                </button>
              );
            })}
          </div>

          {takes.length >= 3 && (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <label className="sr-only" htmlFor="compare-slot-a">
                Take for slot A
              </label>
              <select
                id="compare-slot-a"
                value={takeA.id}
                onChange={(e) => setSlotAId(e.target.value)}
                className="w-full rounded-md border border-[#D4D9DF] bg-white px-2 py-1 text-[11px] text-[#4A515A] focus:border-[#C43A28] focus:outline-none"
              >
                {takes.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === takeB.id}>
                    A: Take {t.takeNumber} ({shortVoice(t.voiceSummary)})
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="compare-slot-b">
                Take for slot B
              </label>
              <select
                id="compare-slot-b"
                value={takeB.id}
                onChange={(e) => setSlotBId(e.target.value)}
                className="w-full rounded-md border border-[#D4D9DF] bg-white px-2 py-1 text-[11px] text-[#4A515A] focus:border-[#C43A28] focus:outline-none"
              >
                {takes.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === takeA.id}>
                    B: Take {t.takeNumber} ({shortVoice(t.voiceSummary)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="mt-2 text-[10px] leading-snug text-[#68707A]">
            Switching between A and B keeps your playback position.
          </p>
        </div>
      )}

      {/* Take List */}
      <ul className="mt-3 divide-y divide-[#EAEDF0]">
        {takes.map((take) => {
          const isActive = activeTakeId === take.id;
          return (
            <li
              key={take.id}
              className={`flex items-center gap-2.5 py-2.5 first:pt-1 last:pb-0 ${
                isActive ? '-mx-2 rounded-lg bg-[#FDF4F2] px-2' : ''
              }`}
            >
              <button
                type="button"
                aria-label={`Play Take ${take.takeNumber} (${take.voiceSummary})`}
                onClick={() => onSelectTake(take, false)}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isActive
                    ? 'bg-[#C43A28] text-white'
                    : 'bg-[#EEF0F3] text-[#4A515A] hover:bg-[#111315] hover:text-white'
                }`}
              >
                <Play className="ml-0.5 h-3 w-3 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => onSelectTake(take, false)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex flex-wrap items-center gap-x-1.5 text-xs">
                  <span className="font-semibold text-[#111315]">
                    Take {take.takeNumber}
                  </span>
                  {take.isMaster && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#16794B]">
                      <Check className="h-2.5 w-2.5" />
                      Master
                    </span>
                  )}
                  <span className="font-mono text-[10px] tabular-nums text-[#68707A]">
                    {take.durationSeconds > 0 ? formatTimecode(take.durationSeconds) : '--:--'}
                  </span>
                </span>
                <span className="block truncate text-[11px] text-[#68707A]">
                  {take.voiceSummary}
                  {take.createdAt ? ` · ${formatTakeTimestamp(take.createdAt)}` : ''}
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                {!take.isMaster && (
                  <button
                    type="button"
                    title="Set as Master take for Saved Audio"
                    aria-label={`Set Take ${take.takeNumber} as Master`}
                    onClick={() => onSetMasterTake(take.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#68707A] transition-colors hover:bg-[#ECFDF5] hover:text-[#16794B]"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  title={`Delete Take ${take.takeNumber}`}
                  aria-label={`Delete Take ${take.takeNumber}`}
                  onClick={() => onDeleteTake(take.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#68707A] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
