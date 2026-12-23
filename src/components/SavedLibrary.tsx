import { useMemo, useState } from 'react';
import { Play, Search, Trash2 } from 'lucide-react';
import type { EpisodeRecord, StudioMode } from '../types/studio';
import { formatTimecode } from '../utils/scriptUtils';
import { ExportMenu, type ExportFormat } from './ExportMenu';

interface SavedLibraryProps {
  episodes: EpisodeRecord[];
  onOpenEpisode: (episode: EpisodeRecord) => void;
  onPlayEpisode: (episode: EpisodeRecord) => void;
  onExportEpisode: (episode: EpisodeRecord, format: ExportFormat) => Promise<void>;
  onDeleteEpisode: (id: string) => void;
  onGoToStudio: () => void;
}

export function SavedLibrary({
  episodes,
  onOpenEpisode,
  onPlayEpisode,
  onExportEpisode,
  onDeleteEpisode,
  onGoToStudio,
}: SavedLibraryProps) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | StudioMode>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return episodes.filter((ep) => {
      if (modeFilter !== 'all' && ep.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        ep.title.toLowerCase().includes(q) ||
        ep.sourceText.toLowerCase().includes(q) ||
        ep.hosts.some((h) => h.name.toLowerCase().includes(q))
      );
    });
  }, [episodes, query, modeFilter]);

  return (
    <main className="mx-auto w-full max-w-[1040px] px-4 pt-8 pb-8 sm:px-6 sm:pt-10 lg:px-8 2xl:max-w-[1200px]">
      <div className="flex flex-col gap-6 border-b border-[#DFE3E8] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] leading-[1.1] font-semibold tracking-tight text-[#111315]">
            Saved Audio
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4A515A]">
            Text-to-speech scripts, voice settings, dialogue drafts, and WAV/MP3 recordings with timed SRT and WebVTT captions saved directly in your browser.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#68707A]"
            />
            <label htmlFor="library-search" className="sr-only">
              Search saved episodes
            </label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles or hosts"
              className="min-h-[40px] w-full rounded-lg border border-[#D4D9DF] bg-white py-2 pr-3 pl-9 text-sm text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by format"
            className="grid w-full grid-cols-3 gap-1 rounded-lg bg-[#EAECEF] p-1 sm:flex sm:w-auto sm:items-center"
          >
            {(['all', 'narrator', 'podcast'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={modeFilter === option}
                onClick={() => setModeFilter(option)}
                className={`min-h-[40px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
                  modeFilter === option
                    ? 'bg-white text-[#111315] shadow-xs'
                    : 'text-[#4A515A] hover:text-[#111315]'
                }`}
              >
                {option === 'all'
                  ? 'All'
                  : option === 'narrator'
                  ? 'Speech'
                  : 'Dialogue'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {episodes.length === 0 ? (
        <div className="py-20 text-center">
          <h2 className="font-display text-2xl font-medium text-[#111315]">
            No saved audio yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A515A]">
            Save a draft or generate speech inside the Studio to build your local audio library.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-6 rounded-lg bg-[#C43A28] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A82E1E]"
          >
            Open Studio
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-[#4A515A]">
            No saved episodes match your current search and filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setModeFilter('all');
            }}
            className="mt-4 text-sm font-semibold text-[#C43A28] hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-[#DFE3E8]">
          {filtered.map((episode) => {
            const castLabel =
              episode.mode === 'podcast'
                ? `${episode.hosts[0].name} (${episode.hosts[0].voice}) & ${episode.hosts[1].name} (${episode.hosts[1].voice})`
                : `${episode.narrator.voice} · ${episode.narrator.language}`;
            const updatedLabel = new Date(episode.updatedAt).toLocaleDateString(
              undefined,
              { month: 'short', day: 'numeric', year: 'numeric' }
            );

            return (
              <li
                key={episode.id}
                className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#68707A]">
                    <span className="font-medium text-[#111315]">
                      {episode.mode === 'podcast'
                        ? 'Two-host dialogue'
                        : 'Text to Speech'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{castLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {episode.wordCount} words
                    </span>
                    {episode.durationSeconds ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimecode(episode.durationSeconds)}
                        </span>
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span>{updatedLabel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEpisode(episode)}
                    className="font-display mt-1.5 block text-left text-xl font-semibold text-[#111315] transition-colors hover:text-[#C43A28]"
                  >
                    {episode.title || 'Untitled Episode'}
                  </button>

                  {!episode.hasAudio && (
                    <p className="mt-1 text-xs text-[#68707A]">
                      Draft script only — open in Studio to generate WAV audio.
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {episode.hasAudio && (
                    <>
                      <button
                        type="button"
                        onClick={() => onPlayEpisode(episode)}
                        aria-label={`Play '${episode.title}'`}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#111315] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C43A28] sm:min-h-0"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play
                      </button>
                      <ExportMenu
                        canExportCaptions={
                          episode.mode === 'podcast'
                            ? episode.turns.some((t) => t.text.trim().length > 0)
                            : episode.sourceText.trim().length > 0
                        }
                        placement="bottom"
                        compactIconOnly
                        buttonLabel="Export"
                        ariaLabel={`Export '${episode.title}'`}
                        onExport={(format) => onExportEpisode(episode, format)}
                      />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenEpisode(episode)}
                    aria-label={`Edit '${episode.title}' in Studio`}
                    className="min-h-[40px] whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315] sm:min-h-0"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEpisode(episode.id)}
                    aria-label={`Delete '${episode.title}'`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-[#68707A] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] sm:h-9 sm:w-9"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
