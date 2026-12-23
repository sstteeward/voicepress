import { useMemo, useState } from 'react';
<<<<<<< HEAD
import {
  ArrowUpRight, AudioLines, BookOpen, Bookmark, Check, ChevronRight, Copy,
  FileCode2, FileText, LayoutGrid, MessagesSquare, Mic, Network, Search, SearchX,
} from 'lucide-react';
=======
import { ArrowUpRight, Check, Copy, FileCode2, FileText, Search } from 'lucide-react';
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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
<<<<<<< HEAD
  onNavigate: (view: AppView, mode?: StudioMode, hash?: string) => void;
=======
  onNavigate: (view: AppView, mode?: StudioMode) => void;
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
}

type GroupFilter = 'All' | SitemapGroup;

const GROUP_FILTERS: readonly GroupFilter[] = ['All', ...SITEMAP_GROUPS];

<<<<<<< HEAD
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
=======
export function SitemapView({ onNavigate }: SitemapViewProps) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<GroupFilter>('All');
  const [copied, setCopied] = useState(false);
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730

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

<<<<<<< HEAD
  const includeResources = activeGroup === 'All' || activeGroup === 'Resources';
  const showVoices = includeResources && filteredVoices.length > 0;
  const files = includeResources
    ? searchFiles.filter((file) =>
        `${file.label} ${file.path} ${file.description}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : [];
  const showExtras = showVoices || files.length > 0;
  const hasPages = groupedRoutes.length > 0;
=======
  const showVoices =
    (activeGroup === 'All' || activeGroup === 'Resources') && filteredVoices.length > 0;
  const showSearchFiles = !query.trim() && (activeGroup === 'All' || activeGroup === 'Resources');
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730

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
<<<<<<< HEAD
    onNavigate(view, mode, event.currentTarget.hash);
=======
    onNavigate(view, mode);
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  };

  const handleCopyXmlUrl = async () => {
    try {
      await navigator.clipboard.writeText(xmlUrl);
<<<<<<< HEAD
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 1800);
    } catch {
      setCopyState('manual');
=======
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    }
  };

  return (
<<<<<<< HEAD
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
=======
    <main className="mx-auto w-full max-w-[1040px] px-4 pt-8 pb-8 sm:px-6 sm:pt-10 lg:px-8 2xl:max-w-[1200px]">
      <div className="border-b border-[#DFE3E8] pb-6 sm:pb-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] leading-[1.1] font-semibold tracking-tight text-[#111315]">
              Sitemap
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A515A]">
              Every page and studio mode in Voicepress, organized for quick browsing and search engine indexing.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#68707A]"
            />
            <label htmlFor="sitemap-search" className="sr-only">
              Search pages and voices
            </label>
            <input
              id="sitemap-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter pages, paths, or voices..."
              className="min-h-[42px] w-full rounded-lg border border-[#D4D9DF] bg-white py-2 pr-3 pl-9 text-sm text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:outline-none sm:min-h-[40px]"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter sitemap section"
            onKeyDown={(e) =>
              handleTabListKeyDown(e, GROUP_FILTERS, activeGroup, setActiveGroup)
            }
            className="flex items-center gap-4 overflow-x-auto sm:gap-6"
          >
            {GROUP_FILTERS.map((group) => {
              const selected = activeGroup === group;
              const count =
                group === 'All'
                  ? SITEMAP_ROUTES.length
                  : SITEMAP_ROUTES.filter((r) => r.group === group).length;
              return (
                <button
                  key={group}
                  id={`sitemap-filter-${group.toLowerCase()}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveGroup(group)}
                  className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap pb-2 text-sm font-medium transition-colors sm:min-h-0 sm:pb-2.5 ${
                    selected
                      ? 'text-[#111315]'
                      : 'text-[#68707A] hover:text-[#111315]'
                  }`}
                >
                  <span>{group}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#8A929B]">
                    {count}
                  </span>
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#C43A28]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <p className="font-mono tabular-nums text-xs text-[#68707A]">
            {filteredRoutes.length} {filteredRoutes.length === 1 ? 'route' : 'routes'}
            {showVoices ? ` · ${filteredVoices.length} voices` : ''}
          </p>
        </div>
      </div>

      {groupedRoutes.length === 0 && !showVoices ? (
        <div className="py-16 text-center">
          <p className="text-sm text-[#4A515A]">
            No pages or voices match “{query}”.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveGroup('All');
            }}
            className="mt-4 min-h-[40px] px-2 text-sm font-semibold text-[#C43A28] hover:underline sm:min-h-0"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#DFE3E8]">
          {groupedRoutes.map(({ group, routes }) => (
            <section
              key={group}
              aria-labelledby={`sitemap-group-${group.toLowerCase()}`}
              className="grid gap-5 py-7 sm:py-8 lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)]"
            >
              <div>
                <h2
                  id={`sitemap-group-${group.toLowerCase()}`}
                  className="font-display text-xl font-semibold text-[#111315]"
                >
                  {group}
                </h2>
                <p className="mt-1 font-mono tabular-nums text-xs text-[#8A929B]">
                  {routes.length} {routes.length === 1 ? 'page' : 'pages'}
                </p>
              </div>

              <ul
                className={`grid gap-x-8 gap-y-6 ${
                  routes.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {routes.map((route) => (
                  <li
                    key={route.path}
                    className="min-w-0 border-t border-[#EAEDF0] pt-4 first:border-t-0 first:pt-0 sm:border-t-0 sm:pt-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <a
                        href={route.path}
                        onClick={(e) => handleLinkClick(e, route.view, route.mode)}
                        className="font-display inline-flex min-h-[36px] items-center gap-1 text-lg font-semibold text-[#111315] transition-colors hover:text-[#C43A28] sm:min-h-0"
                      >
                        <span>{route.title}</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8A929B]" />
                      </a>
                      <span className="font-mono text-xs text-[#C43A28]">
                        {route.path}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4A515A]">
                      {route.description}
                    </p>
                    <p className="mt-2 font-mono tabular-nums text-[11px] text-[#68707A]">
                      {route.changefreq} · priority {route.priority}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {showVoices && (
            <section
              aria-labelledby="sitemap-voices-heading"
              className="grid gap-5 py-7 sm:py-8 lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)]"
            >
              <div>
                <h2
                  id="sitemap-voices-heading"
                  className="font-display text-xl font-semibold text-[#111315]"
                >
                  Studio Voices
                </h2>
                <p className="mt-1 font-mono tabular-nums text-xs text-[#8A929B]">
                  {filteredVoices.length} {filteredVoices.length === 1 ? 'voice' : 'voices'}
                </p>
              </div>

              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredVoices.map((voice) => (
                  <li key={voice.id} className="min-w-0">
                    <a
                      href="/voices"
                      onClick={(e) => handleLinkClick(e, 'voices')}
                      className="inline-flex min-h-[36px] items-center text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28] sm:min-h-0"
                    >
                      {voice.name}
                    </a>
                    <p className="text-xs leading-relaxed text-[#4A515A]">
                      {voice.temperament} · {voice.register}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {showSearchFiles && (
            <section
              aria-labelledby="sitemap-xml-heading"
              className="grid gap-5 py-7 sm:py-8 lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)]"
            >
              <h2
                id="sitemap-xml-heading"
                className="font-display text-xl font-semibold text-[#111315]"
              >
                Search Files
              </h2>

              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <a
                      href="/sitemap.xml"
                      className="inline-flex min-h-[40px] flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28] sm:min-h-0"
                    >
                      <FileCode2 className="h-4 w-4 shrink-0 text-[#C43A28]" />
                      <span>XML Sitemap</span>
                      <span className="font-mono text-xs font-normal text-[#68707A]">
                        /sitemap.xml
                      </span>
                    </a>
                    <p className="mt-1 text-sm text-[#4A515A]">
                      Standards-compliant Sitemap 0.9 XML feed listing all canonical Voicepress URLs.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyXmlUrl}
                    className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315] sm:min-h-0 sm:w-auto"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1F6F4A]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>
                </div>

                <div className="border-t border-[#EAEDF0] pt-4">
                  <a
                    href="/robots.txt"
                    className="inline-flex min-h-[40px] flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28] sm:min-h-0"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-[#4A515A]" />
                    <span>Robots File</span>
                    <span className="font-mono text-xs font-normal text-[#68707A]">
                      /robots.txt
                    </span>
                  </a>
                  <p className="mt-1 text-sm text-[#4A515A]">
                    Search engine crawler rules pointing directly to{' '}
                    <span className="font-mono text-xs">/sitemap.xml</span> while excluding{' '}
                    <span className="font-mono text-xs">/api/</span> endpoints.
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    </main>
  );
}
