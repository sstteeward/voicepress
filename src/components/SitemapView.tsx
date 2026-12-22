import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, FileCode2, FileText, Search } from 'lucide-react';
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
  onNavigate: (view: AppView, mode?: StudioMode) => void;
}

type GroupFilter = 'All' | SitemapGroup;

const GROUP_FILTERS: readonly GroupFilter[] = ['All', ...SITEMAP_GROUPS];

export function SitemapView({ onNavigate }: SitemapViewProps) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<GroupFilter>('All');
  const [copied, setCopied] = useState(false);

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

  const showVoices =
    (activeGroup === 'All' || activeGroup === 'Resources') && filteredVoices.length > 0;
  const showSearchFiles = !query.trim() && (activeGroup === 'All' || activeGroup === 'Resources');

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
    onNavigate(view, mode);
  };

  const handleCopyXmlUrl = async () => {
    try {
      await navigator.clipboard.writeText(xmlUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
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
    </main>
  );
}
