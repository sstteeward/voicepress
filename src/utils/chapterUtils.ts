import type { ChapterItem } from '../types/studio';
import { countWords, estimateDurationSeconds, formatTimecode } from './scriptUtils';
import { formatVttTimestamp } from './captionUtils';
import { spliceWavTimeline } from './wavSplice';
import { sumPauseSeconds } from './pronunciationUtils';

function makeChapterId(idx: number): string {
  return `ch-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Splits a long script into ordered chapters using:
 * 1. Explicit Markdown headings (`#` / `##` / `###`) or `---` separators if present
 * 2. Otherwise smart paragraph grouping targeting ~targetWords per chapter
 */
export function autoSplitIntoChapters(
  sourceText: string,
  targetWords = 200
): ChapterItem[] {
  const cleaned = sourceText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const lines = cleaned.split('\n');
  const hasExplicitStructure = lines.some(
    (line) => /^#{1,3}\s+\S/.test(line.trim()) || /^-{3,}$/.test(line.trim())
  );

  if (hasExplicitStructure) {
    const rawChapters: Array<{ title: string; body: string[] }> = [];
    let current: { title: string; body: string[] } = { title: 'Introduction', body: [] };

    for (const line of lines) {
      const t = line.trim();
      if (/^#{1,3}\s+(.+)$/.test(t)) {
        if (current.body.join('\n').trim()) {
          rawChapters.push(current);
        }
        current = { title: t.replace(/^#{1,3}\s+/, '').trim(), body: [] };
      } else if (/^-{3,}$/.test(t)) {
        if (current.body.join('\n').trim()) {
          rawChapters.push(current);
        }
        current = { title: `Chapter ${rawChapters.length + 2}`, body: [] };
      } else {
        current.body.push(line);
      }
    }
    if (current.body.join('\n').trim()) {
      rawChapters.push(current);
    }

    return rawChapters.map((c, idx) => ({
      id: makeChapterId(idx),
      title: c.title || `Chapter ${idx + 1}`,
      text: c.body.join('\n').trim(),
      status: 'idle' as const,
    }));
  }

  // Group paragraphs cleanly toward targetWords
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0) return [];

  const groups: string[][] = [];
  let currentGroup: string[] = [];
  let currentWords = 0;

  for (const para of paragraphs) {
    const w = countWords(para);
    if (currentGroup.length > 0 && currentWords + w > targetWords) {
      groups.push(currentGroup);
      currentGroup = [para];
      currentWords = w;
    } else {
      currentGroup.push(para);
      currentWords += w;
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  return groups.map((paras, idx) => {
    const firstSentence = paras[0].split(/[.!?]/)[0]?.trim() || '';
    const autoTitle =
      firstSentence.length > 0 && firstSentence.length <= 48
        ? firstSentence
        : `Chapter ${idx + 1}`;
    return {
      id: makeChapterId(idx),
      title: autoTitle,
      text: paras.join('\n\n'),
      status: 'idle' as const,
    };
  });
}

export interface ChapterMarker {
  index: number;
  title: string;
  startSec: number;
  endSec: number;
}

export function buildChapterMarkers(
  chapters: ChapterItem[],
  gapSeconds = 1.0
): ChapterMarker[] {
  let cursor = 0;
  return chapters.map((ch, idx) => {
    const dur =
      ch.durationSeconds && ch.durationSeconds > 0
        ? ch.durationSeconds
        : estimateDurationSeconds(countWords(ch.text)) + sumPauseSeconds(ch.text);
    const startSec = cursor;
    const endSec = startSec + Math.max(0.5, dur);
    cursor = endSec + (idx < chapters.length - 1 ? gapSeconds : 0);
    return { index: idx + 1, title: ch.title || `Chapter ${idx + 1}`, startSec, endSec };
  });
}

export function formatChapterMarkersTxt(markers: ChapterMarker[]): string {
  return markers.map((m) => `${formatTimecode(m.startSec)} ${m.title}`).join('\n');
}

export function formatChapterMarkersVtt(markers: ChapterMarker[]): string {
  const blocks = markers.map(
    (m) =>
      `${m.index}\n${formatVttTimestamp(m.startSec)} --> ${formatVttTimestamp(m.endSec)}\n${m.title}`
  );
  return `WEBVTT\n\n${blocks.join('\n\n')}\n`;
}

export function concatChapterWavs(
  wavBuffers: Uint8Array[],
  gapSeconds = 1.0
): Uint8Array | null {
  if (wavBuffers.length === 0) return null;
  const timeline: Array<
    { type: 'wav'; bytes: Uint8Array } | { type: 'silence'; seconds: number }
  > = [];
  wavBuffers.forEach((bytes, idx) => {
    timeline.push({ type: 'wav', bytes });
    if (gapSeconds > 0 && idx < wavBuffers.length - 1) {
      timeline.push({ type: 'silence', seconds: gapSeconds });
    }
  });
  return spliceWavTimeline(timeline);
}
