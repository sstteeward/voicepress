import { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileCode2, FileText } from 'lucide-react';
import type { AppView, StudioMode } from '../types/studio';
import { VOICE_PROFILES } from '../data/voices';
import { SITEMAP_ROUTES, type SitemapRoute } from '../utils/sitemapUtils';

interface SitemapViewProps {
  onNavigate: (view: AppView, mode?: StudioMode) => void;
}

const GROUPS: Array<SitemapRoute['group']> = ['Studio', 'Library', 'Resources'];

export function SitemapView({ onNavigate }: SitemapViewProps) {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const xmlUrl = `${origin}/sitemap.xml`;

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
    <main className="mx-auto max-w-[1040px] px-4 pt-10 pb-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#DFE3E8] pb-7">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111315] sm:text-4xl">
          Sitemap
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A515A]">
          Every page and studio mode in Voicepress, plus direct links to the XML sitemap and crawler instructions.
        </p>
      </div>

      <div className="divide-y divide-[#DFE3E8]">
        {GROUPS.map((group) => {
          const routes = SITEMAP_ROUTES.filter((route) => route.group === group);
          return (
            <section
              key={group}
              aria-labelledby={`sitemap-group-${group.toLowerCase()}`}
              className="grid gap-5 py-8 md:grid-cols-[180px_1fr]"
            >
              <h2
                id={`sitemap-group-${group.toLowerCase()}`}
                className="font-display text-xl font-semibold text-[#111315]"
              >
                {group}
              </h2>

              <ul className="divide-y divide-[#EAEDF0]">
                {routes.map((route) => (
                  <li
                    key={route.path}
                    className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0 flex-1">
                      <a
                        href={route.path}
                        onClick={(e) => handleLinkClick(e, route.view, route.mode)}
                        className="font-display inline-flex items-center gap-1.5 text-lg font-semibold text-[#111315] transition-colors hover:text-[#C43A28]"
                      >
                        {route.title}
                        <ArrowUpRight className="h-4 w-4 text-[#8A929B]" />
                      </a>
                      <p className="mt-1 text-sm leading-relaxed text-[#4A515A]">
                        {route.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#68707A] sm:flex-col sm:items-end sm:pt-1">
                      <span className="font-mono text-[#C43A28]">{route.path}</span>
                      <span className="font-mono tabular-nums">
                        {route.changefreq} · priority {route.priority}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <section
          aria-labelledby="sitemap-voices-heading"
          className="grid gap-5 py-8 md:grid-cols-[180px_1fr]"
        >
          <h2
            id="sitemap-voices-heading"
            className="font-display text-xl font-semibold text-[#111315]"
          >
            Studio Voices
          </h2>

          <ul className="divide-y divide-[#EAEDF0]">
            {VOICE_PROFILES.map((voice) => (
              <li
                key={voice.id}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <a
                  href="/voices"
                  onClick={(e) => handleLinkClick(e, 'voices')}
                  className="text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28]"
                >
                  {voice.name}
                </a>
                <p className="text-sm text-[#4A515A]">
                  {voice.temperament} · {voice.register}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="sitemap-xml-heading"
          className="grid gap-5 py-8 md:grid-cols-[180px_1fr]"
        >
          <h2
            id="sitemap-xml-heading"
            className="font-display text-xl font-semibold text-[#111315]"
          >
            Search Files
          </h2>

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <a
                  href="/sitemap.xml"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28]"
                >
                  <FileCode2 className="h-4 w-4 text-[#C43A28]" />
                  XML Sitemap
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
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315] sm:min-h-0"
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
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#111315] transition-colors hover:text-[#C43A28]"
              >
                <FileText className="h-4 w-4 text-[#4A515A]" />
                Robots File
                <span className="font-mono text-xs font-normal text-[#68707A]">
                  /robots.txt
                </span>
              </a>
              <p className="mt-1 text-sm text-[#4A515A]">
                Search engine crawler rules pointing directly to <span className="font-mono text-xs">/sitemap.xml</span> while excluding <span className="font-mono text-xs">/api/</span> endpoints.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
