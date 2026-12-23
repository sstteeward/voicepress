import { unzipSync, strFromU8 } from 'fflate';

export interface ImportedDocument {
  title: string;
  text: string;
  sourceKind: 'file' | 'url';
  sourceLabel: string;
}

export const SUPPORTED_IMPORT_EXTENSIONS = [
  '.pdf',
  '.txt',
  '.md',
  '.markdown',
  '.html',
  '.htm',
  '.srt',
  '.vtt',
  '.docx',
] as const;

export const MAX_IMPORT_CHARS = 12000;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : ' ';
    });
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

export function normalizeImportedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function extractFromMarkdown(raw: string, fallbackTitle = ''): { title: string; text: string } {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let title = fallbackTitle;
  const cleaned: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!title && /^#\s+(.+)$/.test(trimmed)) {
      title = trimmed.replace(/^#\s+/, '').trim();
      continue;
    }
    // Keep heading text clean so chapter splitter still sees subheadings when needed
    const stripped = line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/^>\s?/, '');
    cleaned.push(stripped);
  }

  return {
    title: title.slice(0, 120),
    text: normalizeImportedText(cleaned.join('\n')),
  };
}

export function extractFromSubtitles(raw: string, fallbackTitle = ''): { title: string; text: string } {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const speechLines: string[] = [];

  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (/^WEBVTT/i.test(t)) continue;
    if (/^(NOTE|STYLE|REGION)\b/i.test(t)) continue;
    if (/^\d+$/.test(t)) continue;
    if (/^\d{2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->\s*\d{2}:\d{2}(:\d{2})?[.,]\d{3}/.test(t)) continue;
    const clean = t.replace(/<[^>]+>/g, '').trim();
    if (clean) speechLines.push(clean);
  }

  return {
    title: fallbackTitle.slice(0, 120),
    text: normalizeImportedText(speechLines.join(' ')),
  };
}

export function extractArticleFromHtml(
  html: string,
  fallbackTitle = ''
): { title: string; text: string } {
  // Prefer og:title or <title> or first <h1>
  const ogMatch = html.match(
    /<meta[^>]+(?:property|name)=["'](?:og:title|twitter:title)["'][^>]+content=["']([^"']+)["'][^>]*>/i
  );
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);

  const rawTitle = ogMatch?.[1] || h1Match?.[1] || titleMatch?.[1] || fallbackTitle;
  const title = decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .replace(/\s*[|–—-]\s*[^|–—-]+$/, (m) => (m.length < 36 ? '' : m))
    .trim()
    .slice(0, 120);

  // Narrow to <article> or <main> when available
  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  let scope = articleMatch?.[1] || mainMatch?.[1] || bodyMatch?.[1] || html;

  // Strip non-content boilerplate blocks
  scope = scope
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|header|aside|form|button|select)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

  // Insert paragraph breaks around block elements
  scope = scope
    .replace(/<\/?(p|div|section|br|li|h[1-6]|blockquote|tr)\b[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(scope);
  const paragraphs = decoded
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);

  // Deduplicate exact repeated heading matching title at the top
  const cleaned = paragraphs.filter((p, idx) => {
    if (idx === 0 && title && p.toLowerCase() === title.toLowerCase()) return false;
    return p.length >= 2;
  });

  return {
    title: title || fallbackTitle,
    text: normalizeImportedText(cleaned.join('\n\n')),
  };
}

export function extractTextFromDocxBytes(
  bytes: Uint8Array,
  fallbackTitle = ''
): { title: string; text: string } {
  const archive = unzipSync(bytes);
  const docEntry = archive['word/document.xml'];
  if (!docEntry) {
    throw new Error('This DOCX file does not contain readable document text.');
  }
  const xml = strFromU8(docEntry);

  const paragraphs: string[] = [];
  const pMatches = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];

  for (const pXml of pMatches) {
    const withBreaks = pXml
      .replace(/<w:tab\/>/g, ' ')
      .replace(/<w:br\b[^>]*\/>/g, '\n');
    const runs = withBreaks.match(/<w:t(?:\s+[^>]*)?>[\s\S]*?<\/w:t>/g) ?? [];
    const text = decodeHtmlEntities(
      runs.map((r) => r.replace(/<[^>]+>/g, '')).join('')
    ).trim();
    if (text) paragraphs.push(text);
  }

  let title = fallbackTitle;
  if (paragraphs.length > 1 && paragraphs[0].length <= 90 && !/[.!?]$/.test(paragraphs[0])) {
    title = paragraphs[0];
  }

  return {
    title: title.slice(0, 120),
    text: normalizeImportedText(paragraphs.join('\n\n')),
  };
}

export function parseImportedFileBytes(
  filename: string,
  bytes: Uint8Array
): ImportedDocument {
  const lower = filename.toLowerCase();
  const fallbackTitle = stripExtension(filename) || 'Imported Draft';

  if (lower.endsWith('.docx')) {
    const res = extractTextFromDocxBytes(bytes, '');
    return {
      title: res.title || fallbackTitle,
      text: res.text,
      sourceKind: 'file',
      sourceLabel: filename,
    };
  }

  const rawText = new TextDecoder('utf-8').decode(bytes);

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const res = extractArticleFromHtml(rawText, '');
    return {
      title: res.title || fallbackTitle,
      text: res.text,
      sourceKind: 'file',
      sourceLabel: filename,
    };
  }

  if (lower.endsWith('.srt') || lower.endsWith('.vtt')) {
    const res = extractFromSubtitles(rawText, '');
    return {
      title: res.title || fallbackTitle,
      text: res.text,
      sourceKind: 'file',
      sourceLabel: filename,
    };
  }

  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    const res = extractFromMarkdown(rawText, '');
    return {
      title: res.title || fallbackTitle,
      text: res.text,
      sourceKind: 'file',
      sourceLabel: filename,
    };
  }

  return {
    title: fallbackTitle,
    text: normalizeImportedText(rawText),
    sourceKind: 'file',
    sourceLabel: filename,
  };
}

/**
 * Validates that a user-supplied URL uses http/https and does not target
 * loopback, link-local, metadata, or private RFC1918 IP ranges.
 */
export function validatePublicImportUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Enter a valid web URL starting with https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Private or local network URLs cannot be imported.');
  }

  // Block private IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      throw new Error('Private or internal IP addresses cannot be imported.');
    }
  }

  // Block common private IPv6 prefixes
  if (host.includes(':')) {
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      throw new Error('Private IPv6 addresses cannot be imported.');
    }
  }

  return parsed;
}
