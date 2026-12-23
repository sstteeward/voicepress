import { Sheet } from './Sheet';
import { useRef } from 'react';
import { Star, FolderOpen } from 'lucide-react';
import { report, notify } from '../utils/production';
import { useMemo, useState } from 'react';
import {
  AudioLines,
  Bookmark,
  FileText,
  LayoutGrid,
  MessagesSquare,
  Mic,
  Play,
  Search,
  SearchX,
  Trash2,
} from 'lucide-react';
import type { EpisodeRecord, StudioMode } from '../types/studio';
import { ConfirmDialog } from './ConfirmDialog';
import { formatTimecode } from '../utils/scriptUtils';
import { ExportMenu, type ExportFormat } from './ExportMenu';

interface SavedLibraryProps {
  change: (p: EpisodeRecord) => void;
  backup: (p?: EpisodeRecord) => Promise<void>;
  restore: (input: EpisodeRecord | File) => Promise<void>;
  episodes: EpisodeRecord[];
  onOpenEpisode: (episode: EpisodeRecord) => void;
  onPlayEpisode: (episode: EpisodeRecord) => void;
  onExportEpisode: (episode: EpisodeRecord, format: ExportFormat) => Promise<void>;
  onDeleteEpisode: (id: string) => void;
  onGoToStudio: () => void;
}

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

export function SavedLibrary({
  episodes,
  change,
  backup,
  restore,
  onOpenEpisode,
  onPlayEpisode,
  onExportEpisode,
  onDeleteEpisode,
  onGoToStudio,
}: SavedLibraryProps) {
  const [editing, edit] = useState<EpisodeRecord | null>(null),
    [filter, choose] = useState(''),
    [busy, wait] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  async function run(task: () => Promise<void>) {
    wait(true);
    try {
      await task();
      edit(null);
    } catch (e) {
      report(e);
    } finally {
      wait(false);
    }
  }
  const [pendingDelete, setPendingDelete] = useState<EpisodeRecord | null>(null);
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | StudioMode>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return episodes
      .filter((ep) => {
        if (
          (filter === 'favorites' && !ep.favorite) ||
          (filter === 'recent' && !ep.opened) ||
          (filter.startsWith('folder:') && ep.folder !== filter.slice(7))
        )
          return false;
        if (modeFilter !== 'all' && ep.mode !== modeFilter) return false;
        if (!q) return true;
        return (
          ep.tags?.some((t) => t.toLowerCase().includes(q)) ||
          ep.title.toLowerCase().includes(q) ||
          ep.sourceText.toLowerCase().includes(q) ||
          (ep.mode === 'podcast' && ep.turns.some((turn) => turn.text.toLowerCase().includes(q))) ||
          ep.hosts.some((h) => h.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (filter === 'recent' ? (b.opened ?? 0) - (a.opened ?? 0) : 0));
  }, [episodes, query, modeFilter, filter]);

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

      <fieldset disabled={busy} className="vp mb-5 flex flex-wrap items-center gap-2">
        <label>
          <span className="sr-only">Project collection</span>
          <select value={filter} onChange={(e) => choose(e.target.value)}>
            <option value="">All projects</option>
            <option value="recent">Recently opened</option>
            <option value="favorites">Favorites</option>
            {[...new Set(episodes.map((p) => p.folder).filter(Boolean))].map((f) => (
              <option key={f} value={'folder:' + f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => run(() => backup())}>Back up library</button>
        <button onClick={() => picker.current?.click()}>Restore backup</button>
        <input
          ref={picker}
          type="file"
          hidden
          accept=".voicepress"
          aria-label="Import backup"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void run(() => restore(file));
          }}
        />
        {busy && <span role="status">Processing archive…</span>}
      </fieldset>
      {editing && (
        <Sheet title="Project details" close={() => edit(null)}>
          <fieldset disabled={busy} className="grid gap-4">
            <label>
              Title
              <input
                value={editing.title}
                onChange={(e) => edit({ ...editing, title: e.target.value })}
              />
            </label>
            <label>
              Folder
              <input
                placeholder="Enter a new or existing folder"
                list="folders"
                value={editing.folder || ''}
                onChange={(e) => edit({ ...editing, folder: e.target.value })}
              />
            </label>
            <datalist id="folders">
              {[...new Set(episodes.map((p) => p.folder))].map((f) => f && <option key={f}>{f}</option>)}
            </datalist>
            <label>
              Tags, separated by commas
              <input
                value={editing.tags?.join(',') || ''}
                onChange={(e) => edit({ ...editing, tags: e.target.value.split(',') })}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                className="primary"
                onClick={() => {
                  change({
                    ...editing,
                    folder: editing.folder?.trim(),
                    tags: editing.tags?.map((x) => x.trim()).filter(Boolean),
                  });
                  edit(null);
                  notify('Project updated');
                }}
              >
                Save details
              </button>
              <button onClick={() => run(() => restore(episodes.find((p) => p.id === editing.id)!))}>
                Duplicate
              </button>
              <button onClick={() => run(() => backup(episodes.find((p) => p.id === editing.id)))}>
                Back up project
              </button>
            </div>
          </fieldset>
        </Sheet>
      )}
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
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
              />
              <label htmlFor="library-search" className="sr-only">
                Search saved episodes
              </label>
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
                    choose('');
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
                    <li
                      key={episode.id}
                      className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center lg:gap-5 lg:p-6"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent sm:size-12">
                          <Icon aria-hidden="true" className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-secondary">
                            {dialogue ? 'Dialogue' : 'Text to Speech'}
                            {episode.hasAudio ? (
                              <span className="inline-flex items-center gap-1 text-accent">
                                <AudioLines aria-hidden="true" className="size-3.5" />
                                {episode.durationSeconds
                                  ? formatTimecode(episode.durationSeconds)
                                  : 'Audio'}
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
                          <div className="vp my-2 flex flex-wrap items-center gap-2 wrap-anywhere">
                            <button
                              aria-label={'Favorite ' + title}
                              aria-pressed={!!episode.favorite}
                              onClick={() => change({ ...episode, favorite: !episode.favorite })}
                            >
                              <Star size={14} fill={episode.favorite ? 'currentColor' : 'none'} />
                            </button>
                            <button onClick={() => edit(episode)}>
                              <FolderOpen size={15} />
                              Manage
                            </button>
                            {episode.folder} {episode.tags?.map((t) => '#' + t).join(' ')}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-ink-secondary">
                            <span className="wrap-anywhere">{cast}</span>
                            <span>
                              {episode.wordCount} {episode.wordCount === 1 ? 'word' : 'words'}
                            </span>
                            <time dateTime={episode.updatedAt}>
                              {new Date(episode.updatedAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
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
                            canExportCaptions={
                              dialogue
                                ? episode.turns.some((turn) => turn.text.trim().length > 0)
                                : episode.sourceText.trim().length > 0
                            }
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
      )}
    </main>
  );
}
