import { useMemo, useState } from 'react';
<<<<<<< HEAD
import { AudioLines, Bookmark, FileText, LayoutGrid, MessagesSquare, Mic, Play, Search, SearchX, Trash2 } from 'lucide-react';
import type { EpisodeRecord, StudioMode } from '../types/studio';
import { ConfirmDialog } from './ConfirmDialog';
=======
import { Play, Search, Trash2 } from 'lucide-react';
import type { EpisodeRecord, StudioMode } from '../types/studio';
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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

<<<<<<< HEAD
const formats = [
  { id: 'all', label: 'All', Icon: LayoutGrid },
  { id: 'narrator', label: 'Speech', Icon: Mic },
  { id: 'podcast', label: 'Dialogue', Icon: MessagesSquare },
] as const;

function LibraryArtwork() {
  return (
    <div aria-hidden="true" className="relative mx-auto mb-6 flex h-24 w-44 items-center justify-center">
      <div className="absolute left-2 flex h-16 w-14 -rotate-12 items-center rounded-xl border border-line bg-canvas pl-2 text-ink-muted">
        <FileText className="size-5" />
      </div>
      <div className="absolute right-2 flex h-16 w-14 rotate-12 items-center justify-end rounded-xl border border-line bg-canvas pr-2 text-ink-muted">
        <MessagesSquare className="size-5" />
      </div>
      <div className="relative flex h-20 w-24 items-center justify-center gap-1 rounded-2xl border border-line bg-surface shadow-md">
        {[10, 22, 15, 34, 48, 27, 39, 19, 26, 12].map((height) => (
          <span key={height} className="w-1 rounded-full bg-accent" style={{ height }} />
        ))}
      </div>
    </div>
  );
}

=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
export function SavedLibrary({
  episodes,
  onOpenEpisode,
  onPlayEpisode,
  onExportEpisode,
  onDeleteEpisode,
  onGoToStudio,
}: SavedLibraryProps) {
<<<<<<< HEAD
  const [pendingDelete, setPendingDelete] = useState<EpisodeRecord | null>(null);
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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
<<<<<<< HEAD
        (ep.mode === 'podcast' && ep.turns.some((turn) => turn.text.toLowerCase().includes(q))) ||
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
        ep.hosts.some((h) => h.name.toLowerCase().includes(q))
      );
    });
  }, [episodes, query, modeFilter]);

<<<<<<< HEAD
  const openStudio = (
    <button
      type="button"
      onClick={onGoToStudio}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
    >
      <AudioLines aria-hidden="true" className="size-4" />
      Open Studio
    </button>
  );

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 2xl:max-w-[1440px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,2.5vw,2.125rem)] leading-tight font-semibold tracking-tight text-ink">
            Saved Audio
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            Your drafts and recordings are stored in this browser.
          </p>
        </div>
        {episodes.length > 0 && openStudio}
      </div>

      {episodes.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-5 py-12 text-center shadow-xs sm:py-20">
          <LibraryArtwork />
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
            No saved audio yet
          </h2>
          <p className="mx-auto mt-2 mb-6 max-w-sm text-sm leading-relaxed text-ink-secondary">
            Save a draft or generate audio in Studio to return to it here.
          </p>
          {openStudio}
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter by format"
              className="grid grid-cols-[auto_1fr_1fr] gap-1 rounded-xl border border-line bg-surface-muted p-1 sm:flex"
            >
              {formats.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={modeFilter === id}
                  onClick={() => setModeFilter(id)}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-ink-secondary transition-colors hover:text-accent aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-xs aria-pressed:ring-1 aria-pressed:ring-line sm:gap-2 sm:px-4 sm:text-[13px]"
                >
                  <Icon aria-hidden="true" className="hidden size-4 min-[370px]:block" />
                  {label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64 lg:w-80">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
              <label htmlFor="library-search" className="sr-only">Search saved episodes</label>
              <input
                id="library-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, scripts or hosts"
                className="min-h-11 w-full rounded-lg border border-line bg-surface py-2 pr-3 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface shadow-xs">
            {filtered.length === 0 ? (
              <div className="px-4 py-14 text-center">
                <SearchX aria-hidden="true" className="mx-auto mb-3 size-8 text-ink-muted" />
                <h2 className="font-display text-xl font-semibold text-ink">No matches found</h2>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setModeFilter('all');
                  }}
                  className="mt-3 min-h-10 rounded-lg border border-line bg-canvas px-4 text-[13px] font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((episode) => {
                  const dialogue = episode.mode === 'podcast';
                  const title = episode.title || (dialogue ? 'Untitled episode' : 'Untitled speech');
                  const cast = dialogue
                    ? episode.hosts.map((host) => `${host.name} (${host.voice})`).join(' & ')
                    : `${episode.narrator.voice} · ${episode.narrator.language}`;
                  const Icon = dialogue ? MessagesSquare : Mic;
                  return (
                    <li key={episode.id} className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center lg:gap-5 lg:p-6">
                      <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent sm:size-12">
                          <Icon aria-hidden="true" className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-secondary">
                            {dialogue ? 'Two-Host Dialogue' : 'Text to Speech'}
                            {episode.hasAudio ? (
                              <span className="inline-flex items-center gap-1 text-accent">
                                <AudioLines aria-hidden="true" className="size-3.5" />
                                {episode.durationSeconds ? formatTimecode(episode.durationSeconds) : 'Audio'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-semibold">
                                <Bookmark aria-hidden="true" className="size-3" /> Draft
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenEpisode(episode)}
                            className="mt-1 block max-w-full text-left font-display text-xl leading-snug font-semibold tracking-tight wrap-anywhere text-ink transition-colors hover:text-accent"
                          >
                            {title}
                          </button>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-ink-secondary">
                            <span className="wrap-anywhere">{cast}</span>
                            <span>{episode.wordCount} {episode.wordCount === 1 ? 'word' : 'words'}</span>
                            <time dateTime={episode.updatedAt}>
                              {new Date(episode.updatedAt).toLocaleDateString(undefined, {
                                month: 'short', day: 'numeric', year: 'numeric',
                              })}
                            </time>
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 border-t border-line pt-3 md:border-0 md:pt-0">
                        {episode.hasAudio && (
                          <button
                            type="button"
                            onClick={() => onPlayEpisode(episode)}
                            aria-label={`Play '${title}'`}
                            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
                          >
                            <Play aria-hidden="true" className="size-3.5 fill-current" />
                            Play
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEpisode(episode)}
                          aria-label={`Edit '${title}' in Studio`}
                          className="min-h-10 whitespace-nowrap rounded-lg border border-line bg-canvas px-4 text-[13px] font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(episode)}
                          aria-label={`Delete '${title}'`}
                          className="ml-auto grid size-10 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-red-50 hover:text-accent"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                        {episode.hasAudio && (
                          <ExportMenu
                            canExportCaptions={dialogue
                              ? episode.turns.some((turn) => turn.text.trim().length > 0)
                              : episode.sourceText.trim().length > 0}
                            placement="top"
                            compactIconOnly
                            buttonLabel="Export"
                            ariaLabel={`Export '${title}'`}
                            onExport={(format) => onExportEpisode(episode, format)}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
      {pendingDelete && (
        <ConfirmDialog
          isOpen
          title={pendingDelete.hasAudio ? 'Delete recording?' : 'Delete draft?'}
          description={`“${pendingDelete.title || 'Untitled episode'}” and all its takes will be removed from this browser. This cannot be undone.`}
          confirmLabel="Delete"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            onDeleteEpisode(pendingDelete.id);
            setPendingDelete(null);
          }}
        />
=======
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
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
      )}
    </main>
  );
}
