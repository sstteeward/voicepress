import type { AppView, StudioMode } from '../types/studio';

export interface SitemapRoute {
  path: string;
  view: AppView;
  mode?: StudioMode;
  title: string;
  pageTitle: string;
  description: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  group: 'Studio' | 'Library' | 'Resources';
}

export const SITEMAP_ROUTES: readonly SitemapRoute[] = [
  {
    path: '/',
    view: 'studio',
    mode: 'narrator',
    title: 'Text to Speech Studio',
    pageTitle: 'Voicepress — Text to Speech & Dialogue Studio',
    description:
      'Convert text, articles, and scripts into natural studio speech with custom voices and styles—plus a built-in two-host dialogue studio.',
    changefreq: 'weekly',
    priority: '1.0',
    group: 'Studio',
  },
  {
    path: '/dialogue',
    view: 'studio',
    mode: 'podcast',
    title: 'Two-Host Dialogue Studio',
    pageTitle: 'Two-Host Dialogue Studio — Voicepress',
    description:
      'Turn pasted articles into alternating two-host scripts and generate expressive multi-speaker WAV dialogue.',
    changefreq: 'weekly',
    priority: '0.9',
    group: 'Studio',
  },
  {
    path: '/voices',
    view: 'voices',
    title: 'Voice Guide',
    pageTitle: 'Voice Guide — Voicepress',
    description:
      'Preview all five studio voices and explore expressive vocal cues before assigning them to your script.',
    changefreq: 'monthly',
    priority: '0.8',
    group: 'Resources',
  },
  {
    path: '/saved',
    view: 'library',
    title: 'Saved Audio',
    pageTitle: 'Saved Audio — Voicepress',
    description:
      'Search, play, reopen, and download your saved text-to-speech scripts and two-host dialogue recordings.',
    changefreq: 'weekly',
    priority: '0.7',
    group: 'Library',
  },
  {
    path: '/sitemap',
    view: 'sitemap',
    title: 'Sitemap',
    pageTitle: 'Sitemap — Voicepress',
    description:
      'Browse every Voicepress page, studio mode, voice resource, and machine-readable XML sitemap link.',
    changefreq: 'monthly',
    priority: '0.4',
    group: 'Resources',
  },
] as const;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return 'http://localhost:3000';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'http://localhost:3000';
    }
    return parsed.origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function resolveRouteFromPath(pathname: string): SitemapRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const match = SITEMAP_ROUTES.find((route) => route.path === normalized);
  return match ?? SITEMAP_ROUTES[0];
}

export function getPathForView(view: AppView, mode: StudioMode): string {
  if (view === 'studio') {
    return mode === 'podcast' ? '/dialogue' : '/';
  }
  if (view === 'library') {
    return '/saved';
  }
  if (view === 'voices') {
    return '/voices';
  }
  return '/sitemap';
}

export function buildSitemapXml(
  baseUrl: string,
  lastModDate: string = new Date().toISOString().slice(0, 10)
): string {
  const origin = normalizeBaseUrl(baseUrl);
  const safeLastMod = /^\d{4}-\d{2}-\d{2}$/.test(lastModDate)
    ? lastModDate
    : new Date().toISOString().slice(0, 10);

  const entries = SITEMAP_ROUTES.map((route) => {
    const loc = `${origin}${route.path}`;
    return [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(safeLastMod)}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}
