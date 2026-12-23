import type { DialogueTurn, HostConfig, SpeakerRole, TurnTiming } from '../types/studio';

export function countWords(text: string): number {
  const cleaned = text
    .replace(/\[pause\s+\d+(?:\.\d+)?s?\]/gi, ' ')
    .replace(/<[a-z]+>/gi, ' ')
    .replace(/\|[^|]+\|/g, (m) => m.slice(1, -1))
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateDurationSeconds(wordCount: number, wordsPerMinute = 152): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round((wordCount / wordsPerMinute) * 60));
}

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds + 1e-3) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function cleanArticleText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function splitArticleIntoParagraphs(raw: string): string[] {
  const cleaned = cleanArticleText(raw);
  if (!cleaned) return [];
  return cleaned
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean);
}

let turnIdCounter = 0;
export function createTurnId(): string {
  turnIdCounter += 1;
  return `turn-${Date.now().toString(36)}-${turnIdCounter}`;
}

export function formatTurnsToRawScript(
  turns: DialogueTurn[],
  hosts: [HostConfig, HostConfig]
): string {
  const nameA = hosts[0].name.trim() || 'Host A';
  const nameB = hosts[1].name.trim() || 'Host B';
  return turns
    .map((turn) => `${turn.speaker === 'A' ? nameA : nameB}: ${turn.text.trim()}`)
    .join('\n\n');
}

export function parseRawScript(
  raw: string,
  hosts: [HostConfig, HostConfig]
): DialogueTurn[] {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const nameA = (hosts[0].name.trim() || 'Host A').toLowerCase();
  const nameB = (hosts[1].name.trim() || 'Host B').toLowerCase();

  const turns: DialogueTurn[] = [];
  let lastSpeaker: SpeakerRole = 'A';

  for (const line of lines) {
    const match = line.match(/^([^:]{1,28}):\s*(.+)$/);
    if (match) {
      const label = match[1].trim().toLowerCase();
      const spoken = match[2].trim();
      let speaker: SpeakerRole;
      if (label === nameA || label === 'host a' || label === 'a' || label === 'speaker 1') {
        speaker = 'A';
      } else if (label === nameB || label === 'host b' || label === 'b' || label === 'speaker 2') {
        speaker = 'B';
      } else {
        speaker = lastSpeaker === 'A' ? 'B' : 'A';
      }
      lastSpeaker = speaker;
      turns.push({ id: createTurnId(), speaker, text: spoken });
    } else if (turns.length > 0) {
      const prev = turns[turns.length - 1];
      prev.text = `${prev.text} ${line}`.trim();
    } else {
      turns.push({ id: createTurnId(), speaker: 'A', text: line });
    }
  }

  return turns;
}

export function insertCueIntoText(
  text: string,
  cue: string,
  cursorPos?: number | null
): { nextText: string; nextCursor: number } {
  if (typeof cursorPos === 'number' && cursorPos >= 0 && cursorPos <= text.length) {
    const before = text.slice(0, cursorPos);
    const after = text.slice(cursorPos);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
    const snippet = `${needsLeadingSpace ? ' ' : ''}${cue}${needsTrailingSpace ? ' ' : ''}`;
    return {
      nextText: `${before}${snippet}${after}`,
      nextCursor: before.length + snippet.length,
    };
  }
  const trimmed = text.trimEnd();
  const nextText = trimmed ? `${trimmed} ${cue}` : cue;
  return { nextText, nextCursor: nextText.length };
}

export function computeTurnTimings(
  turns: DialogueTurn[],
  totalDurationSeconds: number
): TurnTiming[] {
  if (turns.length === 0 || !Number.isFinite(totalDurationSeconds) || totalDurationSeconds <= 0) {
    return [];
  }

  const weights = turns.map((turn) => Math.max(8, turn.text.trim().length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let cursor = 0;
  return turns.map((turn, index) => {
    const portion = (weights[index] / totalWeight) * totalDurationSeconds;
    const startSec = cursor;
    const endSec = index === turns.length - 1 ? totalDurationSeconds : cursor + portion;
    cursor = endSec;
    return {
      id: turn.id,
      speaker: turn.speaker,
      startSec,
      endSec,
    };
  });
}

export function findActiveTurnId(
  timings: TurnTiming[],
  currentTimeSeconds: number
): string | null {
  if (timings.length === 0) return null;
  for (const timing of timings) {
    if (currentTimeSeconds >= timing.startSec && currentTimeSeconds < timing.endSec) {
      return timing.id;
    }
  }
  if (currentTimeSeconds >= timings[timings.length - 1].startSec) {
    return timings[timings.length - 1].id;
  }
  return timings[0].id;
}

export function sanitizeExportFilename(
  title: string,
  extension: 'wav' | 'mp3' | 'srt' | 'vtt',
  fallback = 'voicepress-episode'
): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || fallback}.${extension}`;
}

export function sanitizeFilename(title: string, fallback = 'voicepress-episode'): string {
  return sanitizeExportFilename(title, 'wav', fallback);
}

export function getDialogueWordCount(turns: DialogueTurn[]): number {
  return turns.reduce((sum, turn) => sum + countWords(turn.text), 0);
}

export function createDraftSnapshot(draft: {
  title: string;
  sourceText: string;
  turns: DialogueTurn[];
  hosts: [HostConfig, HostConfig];
  narrator: {
    voice: string;
    language: string;
    engine: string;
    stylePresetId: string;
    stylePrompt: string;
  };
}): string {
  return JSON.stringify({
    title: draft.title,
    sourceText: draft.sourceText,
    turns: draft.turns.map((t) => ({ speaker: t.speaker, text: t.text })),
    hosts: draft.hosts.map((h) => ({
      role: h.role,
      name: h.name,
      voice: h.voice,
      stylePresetId: h.stylePresetId,
      stylePrompt: h.stylePrompt,
    })),
    narrator: {
      voice: draft.narrator.voice,
      language: draft.narrator.language,
      engine: draft.narrator.engine,
      stylePresetId: draft.narrator.stylePresetId,
      stylePrompt: draft.narrator.stylePrompt,
    },
  });
}
