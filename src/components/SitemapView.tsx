import { useMemo, useState } from 'react';
import {
  ArrowUpRight, AudioLines, BookOpen, Bookmark, Check, ChevronRight, Copy,
  FileCode2, FileText, LayoutGrid, MessagesSquare, Mic, Network, Search, SearchX,
} from 'lucide-react';
import type { AppView, StudioMode } from '../types/studio';
import { VOICE_PROFILES } from '../data/voices';
import { handleTabListKeyDown } from '../utils/tabKeyboard';
import {
  SITEMAP_GROUPS,
  SITEMAP_ROUTES,
  type SitemapGroup,
  filterSitemapRoutes,
  groupSitemapRoutes,
} from '../utils/sitemapUtils';

interface SitemapViewProps {
  onNavigate: (view: AppView, mode?: StudioMode, hash?: string) => void;
}

type GroupFilter = 'All' | SitemapGroup;

const GROUP_FILTERS: readonly GroupFilter[] = ['All', ...SITEMAP_GROUPS];

const groupIcons = { All: LayoutGrid, Studio: Mic, Library: Bookmark, Resources: BookOpen };
const pageIcons = { studio: Mic, library: Bookmark, voices: AudioLines, sitemap: Network };
const searchFiles = [
  { path: '/sitemap.xml', label: 'XML Sitemap', Icon: FileCode2, description: 'Canonical page URLs for search engines.' },
  { path: '/robots.txt', label: 'Robots File', Icon: FileText, description: 'Crawler rules and the sitemap location.' },
];

export function SitemapView({ onNavigate }: SitemapViewProps) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<GroupFilter>('All');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const xmlUrl = `${origin}/sitemap.xml`;

  const filteredRoutes = useMemo(
    () => filterSitemapRoutes(SITEMAP_ROUTES, query, activeGroup),
    [query, activeGroup]
  );

  const groupedRoutes = useMemo(
    () => groupSitemapRoutes(filteredRoutes),
    [filteredRoutes]
  );

  const filteredVoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return VOICE_PROFILES;
    return VOICE_PROFILES.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.temperament.toLowerCase().includes(q) ||
        v.register.toLowerCase().includes(q) ||
        v.bestFor.toLowerCase().includes(q)
    );
  }, [query]);

  const includeResources = activeGroup === 'All' || activeGroup === 'Resources';
  const showVoices = includeResources && filteredVoices.length > 0;
  const files = includeResources
    ? searchFiles.filter((file) =>
        `${file.label} ${file.path} ${file.description}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : [];
  const showExtras = showVoices || files.length > 0;
  const hasPages = groupedRoutes.length > 0;

  const handleLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    view: AppView,
    mode?: StudioMode
  ) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(view, mode, event.currentTarget.hash);
  };

  const handleCopyXmlUrl = async () => {
    try {
      await navigator.clipboard.writeText(xmlUrl);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 1800);
    } catch {
      setCopyState('manual');
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 2xl:max-w-[1440px]">
      <div className="mb-5">
        <h1 className="font-display text-[clamp(1.75rem,2.5vw,2.125rem)] leading-tight font-semibold tracking-tight text-ink">
          Sitemap
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          Browse Voicepress pages, jump to a voice, or find the files used by search engines.
        </p>
      </div>

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          role="tablist"
          aria-label="Filter sitemap section"
          onKeyDown={(e) => handleTabListKeyDown(e, GROUP_FILTERS, activeGroup, setActiveGroup)}
          className="grid grid-cols-[auto_1fr_1fr_auto] gap-1 rounded-xl border border-line bg-surface-muted p-1 sm:flex sm:self-start"
        >
          {GROUP_FILTERS.map((group) => {
            const Icon = groupIcons[group];
            const selected = group === activeGroup;
            return (
              <button
                key={group}
                type="button"
                id={`sitemap-filter-${group}`}
                role="tab"
                aria-controls="sitemap-results"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveGroup(group)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-accent aria-selected:bg-surface aria-selected:text-accent aria-selected:shadow-xs aria-selected:ring-1 aria-selected:ring-line sm:px-3 sm:text-[13px] lg:gap-2 lg:px-4"
              >
                <Icon aria-hidden="true" className="hidden size-4 min-[480px]:block" />
                {group}
              </button>
            );
          })}
        </div>
        <div className="relative md:w-64 lg:w-80">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <label htmlFor="sitemap-search" className="sr-only">Search pages, voices and files</label>
          <input
            id="sitemap-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, voices or files"
            className="min-h-11 w-full rounded-lg border border-line bg-surface py-2 pr-3 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div
        id="sitemap-results"
        role="tabpanel"
        aria-labelledby={`sitemap-filter-${activeGroup}`}
        className={`grid items-start gap-5 lg:gap-6 ${hasPages && showExtras ? 'lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_396px] 2xl:grid-cols-[minmax(0,1fr)_420px]' : ''}`}
      >
        <span className="sr-only" role="status">
          {filteredRoutes.length} pages, {showVoices ? filteredVoices.length : 0} voices, {files.length} files
        </span>
        {!hasPages && !showExtras && (
          <div className="rounded-2xl border border-line bg-surface px-4 py-14 text-center shadow-xs">
            <SearchX aria-hidden="true" className="mx-auto mb-3 size-8 text-ink-muted" />
            <h2 className="font-display text-xl font-semibold text-ink">No matches found</h2>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveGroup('All');
              }}
              className="mt-3 min-h-10 rounded-lg border border-line bg-canvas px-4 text-[13px] font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Clear filters
            </button>
          </div>
        )}

        {hasPages && (
          <div className="min-w-0 space-y-5">
            {groupedRoutes.map(({ group, routes }) => (
              <section key={group} aria-labelledby={`pages-${group}`} className="rounded-2xl border border-line bg-surface px-4 shadow-xs sm:px-5">
                <div className="flex items-center gap-2 border-b border-line py-3.5">
                  <h2 id={`pages-${group}`} className="font-display text-xl font-semibold tracking-tight text-ink">
                    {group}
                  </h2>
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-secondary">
                    {routes.length} {routes.length === 1 ? 'page' : 'pages'}
                  </span>
                </div>
                <ul className="divide-y divide-line">
                  {routes.map((route) => {
                    const Icon = route.mode === 'podcast' ? MessagesSquare : pageIcons[route.view];
                    return (
                      <li key={route.path}>
                        <a
                          href={route.path}
                          aria-current={route.view === 'sitemap' ? 'page' : undefined}
                          aria-label={route.title}
                          onClick={(e) => handleLinkClick(e, route.view, route.mode)}
                          className="group flex items-start gap-3 rounded-lg py-4 sm:gap-4"
                        >
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent">
                            <Icon aria-hidden="true" className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="text-sm font-semibold text-ink transition-colors group-hover:text-accent group-aria-[current=page]:text-accent">
                                {route.title}
                              </span>
                              <code className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                                {route.path}
                              </code>
                            </span>
                            <span className="mt-1 block text-[13px] leading-5 text-ink-secondary">{route.description}</span>
                          </span>
                          <ArrowUpRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-ink-muted transition-colors group-hover:text-accent" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}

        {showExtras && (
          <div className="min-w-0 space-y-5">
            {showVoices && (
              <section aria-labelledby="sitemap-voices" className="rounded-2xl border border-line bg-surface px-4 shadow-xs sm:px-5">
                <h2 id="sitemap-voices" className="border-b border-line py-3.5 font-display text-xl font-semibold tracking-tight text-ink">
                  Studio Voices
                </h2>
                <ul className="divide-y divide-line">
                  {filteredVoices.map((voice) => (
                    <li key={voice.id}>
                      <a
                        href={`/voices#voice-${voice.id}`}
                        onClick={(e) => handleLinkClick(e, 'voices')}
                        className="group flex items-center gap-3 rounded-lg py-3"
                      >
                        <AudioLines aria-hidden="true" className="size-5 shrink-0 text-accent" />
                        <span className="flex-1">
                          <span className="block text-sm font-semibold text-ink transition-colors group-hover:text-accent">{voice.name}</span>
                          <span className="mt-0.5 block text-xs leading-5 text-ink-secondary">
                            {voice.temperament} &middot; {voice.register}
                          </span>
                        </span>
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted group-hover:text-accent" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {files.length > 0 && (
              <section aria-labelledby="sitemap-files" className="rounded-2xl border border-line bg-surface px-4 shadow-xs sm:px-5">
                <h2 id="sitemap-files" className="border-b border-line py-3.5 font-display text-xl font-semibold tracking-tight text-ink">
                  Search Files
                </h2>
                <ul className="divide-y divide-line">
                  {files.map(({ path, label, Icon, description }) => (
                    <li key={path} className="py-3">
                      <a href={path} className="group flex min-h-10 flex-wrap items-center gap-x-2 text-sm font-semibold text-ink hover:text-accent">
                        <Icon aria-hidden="true" className="size-4 text-accent" />
                        {label}
                        <code className="font-mono text-xs font-normal text-ink-secondary">{path}</code>
                        <ArrowUpRight aria-hidden="true" className="ml-auto size-4 text-ink-muted group-hover:text-accent" />
                      </a>
                      <p className="text-[13px] leading-5 text-ink-secondary">{description}</p>
                      {path === '/sitemap.xml' && (
                        <button
                          type="button"
                          onClick={handleCopyXmlUrl}
                          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-[13px] font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
                        >
                          {copyState === 'copied' ? <Check aria-hidden="true" className="size-4 text-accent" /> : <Copy aria-hidden="true" className="size-4 text-accent" />}
                          <span aria-live="polite">{copyState === 'copied' ? 'Copied' : 'Copy XML URL'}</span>
                        </button>
                      )}
                      {path === '/sitemap.xml' && copyState === 'manual' && (
                        <input readOnly aria-label="XML URL" value={xmlUrl} onFocus={(e) => e.target.select()} className="mt-2 w-full rounded-lg border border-line p-2 text-sm" />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
