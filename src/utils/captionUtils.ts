import type { DialogueTurn, HostConfig } from '../types/studio';
import { splitTextByPauses } from './pronunciationUtils';

export interface CaptionCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

const DEFAULT_MAX_LINE_LENGTH = 42;
const DEFAULT_MAX_LINES_PER_CUE = 2;
const MIN_CUE_DURATION_SEC = 0.6;

/**
 * Strips inline synthesis cues (<breath>, <laugh>, [pause Xs]) and backchannel
 * pipes (|yeah|) so subtitle captions read like clean published text.
 */
export function cleanTextForCaptions(text: string): string {
  return text
    .replace(/\[pause\s+\d+(?:\.\d+)?s?\]/gi, ' ')
    .replace(/<[a-z]+>/gi, ' ')
    .replace(/\|([^|]+)\|/g, '$1')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\n+/g, ' ')
    .trim();
}

/**
 * Wraps caption text into balanced lines (up to maxLineLength per line).
 */
export function wrapSubtitleLines(
  text: string,
  maxLineLength = DEFAULT_MAX_LINE_LENGTH
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxLineLength) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  // Rebalance two-line captions when the second line has a single tiny orphan word
  if (lines.length === 2) {
    const firstWords = lines[0].split(' ');
    const secondWords = lines[1].split(' ');
    if (firstWords.length >= 3 && secondWords.length === 1) {
      const shifted = firstWords.pop()!;
      const candidateFirst = firstWords.join(' ');
      const candidateSecond = `${shifted} ${secondWords[0]}`;
      if (candidateSecond.length <= maxLineLength) {
        return [candidateFirst, candidateSecond];
      }
    }
  }

  return lines;
}

/**
 * Splits a spoken block into readable subtitle chunks (~84 chars, preferring
 * sentence and clause boundaries before falling back to word boundaries).
 */
export function chunkTextForSubtitles(
  text: string,
  maxChars = DEFAULT_MAX_LINE_LENGTH * DEFAULT_MAX_LINES_PER_CUE
): string[] {
  const cleaned = cleanTextForCaptions(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const pushOversizedSentence = (sentence: string) => {
    const clauses = sentence
      .split(/(?<=[,;:\u2014])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);

    let clauseBuf = '';
    for (const clause of clauses) {
      if (!clauseBuf) {
        if (clause.length <= maxChars) {
          clauseBuf = clause;
        } else {
          // Word-level fallback for very long unbroken clauses
          const words = clause.split(/\s+/);
          let wordBuf = '';
          for (const word of words) {
            if (!wordBuf) {
              wordBuf = word;
            } else if (wordBuf.length + 1 + word.length <= maxChars) {
              wordBuf = `${wordBuf} ${word}`;
            } else {
              chunks.push(wordBuf);
              wordBuf = word;
            }
          }
          clauseBuf = wordBuf;
        }
      } else if (clauseBuf.length + 1 + clause.length <= maxChars) {
        clauseBuf = `${clauseBuf} ${clause}`;
      } else {
        chunks.push(clauseBuf);
        clauseBuf = clause;
      }
    }
    if (clauseBuf) {
      if (clauseBuf.length <= maxChars) {
        current = clauseBuf;
      } else {
        chunks.push(clauseBuf);
      }
    }
  };

  for (const sentence of sentences) {
    if (!current) {
      if (sentence.length <= maxChars) {
        current = sentence;
      } else {
        pushOversizedSentence(sentence);
      }
    } else if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = '';
      if (sentence.length <= maxChars) {
        current = sentence;
      } else {
        pushOversizedSentence(sentence);
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function distributeWindow(
  chunks: string[],
  startSec: number,
  endSec: number
): Array<{ startSec: number; endSec: number; text: string }> {
  const cleanChunks = chunks.filter((c) => c.trim().length > 0);
  if (cleanChunks.length === 0 || endSec <= startSec) return [];

  const weights = cleanChunks.map((c) => Math.max(6, c.length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const windowDuration = endSec - startSec;

  let cursor = startSec;
  return cleanChunks.map((chunk, idx) => {
    const share = (weights[idx] / totalWeight) * windowDuration;
    const cueStart = cursor;
    const cueEnd = idx === cleanChunks.length - 1 ? endSec : cursor + share;
    cursor = cueEnd;
    return {
      startSec: cueStart,
      endSec: Math.max(cueStart + Math.min(MIN_CUE_DURATION_SEC, windowDuration), cueEnd),
      text: wrapSubtitleLines(chunk).join('\n'),
    };
  });
}

function buildTimedCuesForTextSpan(
  rawText: string,
  windowStart: number,
  windowEnd: number,
  prefix = ''
): Array<{ startSec: number; endSec: number; text: string }> {
  const segments = splitTextByPauses(rawText);
  const textSegments = segments.filter((s) => s.type === 'text');
  if (textSegments.length === 0 || windowEnd <= windowStart) return [];

  const totalWindow = windowEnd - windowStart;
  const rawPauseTotal = segments
    .filter((s) => s.type === 'pause')
    .reduce((sum, s) => sum + s.seconds, 0);

  // If explicit pauses exceed the resolved audio duration, scale them gently
  const pauseScale =
    rawPauseTotal > 0 && rawPauseTotal >= totalWindow * 0.85
      ? (totalWindow * 0.6) / rawPauseTotal
      : 1;
  const effectivePauseTotal = rawPauseTotal * pauseScale;
  const speakingBudget = Math.max(0.2, totalWindow - effectivePauseTotal);

  const weights = textSegments.map((s) => Math.max(6, cleanTextForCaptions(s.text).length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = windowStart;
  let textIdx = 0;
  const out: Array<{ startSec: number; endSec: number; text: string }> = [];
  const maxBodyChars = prefix
    ? Math.max(36, DEFAULT_MAX_LINE_LENGTH * DEFAULT_MAX_LINES_PER_CUE - prefix.length)
    : DEFAULT_MAX_LINE_LENGTH * DEFAULT_MAX_LINES_PER_CUE;

  for (const seg of segments) {
    if (seg.type === 'pause') {
      cursor += seg.seconds * pauseScale;
      continue;
    }
    const share = (weights[textIdx] / totalWeight) * speakingBudget;
    textIdx += 1;
    const segStart = cursor;
    const segEnd = Math.min(windowEnd, cursor + share);
    cursor = segEnd;

    const chunks = chunkTextForSubtitles(seg.text, maxBodyChars).map((chunk) =>
      prefix ? `${prefix}${chunk}` : chunk
    );
    out.push(...distributeWindow(chunks, segStart, segEnd));
  }

  // Clamp last cue strictly to windowEnd and prevent overlaps
  for (let i = 0; i < out.length; i += 1) {
    if (i < out.length - 1 && out[i].endSec > out[i + 1].startSec) {
      out[i].endSec = out[i + 1].startSec;
    }
    if (out[i].endSec > windowEnd) {
      out[i].endSec = windowEnd;
    }
    if (out[i].endSec < out[i].startSec) {
      out[i].endSec = out[i].startSec;
    }
  }

  return out.filter((c) => c.text.trim().length > 0);
}

/**
 * Generates timed subtitle cues for a single-speaker narration script,
 * reserving exact silence windows for [pause Xs] tokens.
 */
export function buildNarrationCaptions(
  sourceText: string,
  totalDurationSeconds: number
): CaptionCue[] {
  if (!sourceText.trim() || !Number.isFinite(totalDurationSeconds) || totalDurationSeconds <= 0) {
    return [];
  }
  const items = buildTimedCuesForTextSpan(sourceText, 0, totalDurationSeconds);
  return items.map((item, idx) => ({
    index: idx + 1,
    ...item,
  }));
}

/**
 * Generates timed subtitle cues for a two-host dialogue script with speaker labels.
 */
export function buildDialogueCaptions(
  turns: DialogueTurn[],
  hosts: HostConfig[],
  totalDurationSeconds: number
): CaptionCue[] {
  const validTurns = turns.filter((t) => cleanTextForCaptions(t.text).length > 0);
  if (validTurns.length === 0 || !Number.isFinite(totalDurationSeconds) || totalDurationSeconds <= 0) {
    return [];
  }


  const weights = validTurns.map((t) => Math.max(8, cleanTextForCaptions(t.text).length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = 0;
  const items: Array<{ startSec: number; endSec: number; text: string }> = [];

  validTurns.forEach((turn, idx) => {
    const share = (weights[idx] / totalWeight) * totalDurationSeconds;
    const turnStart = cursor;
    const turnEnd = idx === validTurns.length - 1 ? totalDurationSeconds : cursor + share;
    cursor = turnEnd;

    const speakerLabel = `${hosts.find(h => h.role === turn.speaker)?.name.trim() || 'Host ' + turn.speaker}: `;
    items.push(...buildTimedCuesForTextSpan(turn.text, turnStart, turnEnd, speakerLabel));
  });

  return items.map((item, idx) => ({
    index: idx + 1,
    ...item,
  }));
}

function splitTimeComponents(seconds: number): {
  hours: string;
  mins: string;
  secs: string;
  ms: string;
} {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return {
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    ms: String(ms).padStart(3, '0'),
  };
}

export function formatSrtTimestamp(seconds: number): string {
  const { hours, mins, secs, ms } = splitTimeComponents(seconds);
  return `${hours}:${mins}:${secs},${ms}`;
}

export function formatVttTimestamp(seconds: number): string {
  const { hours, mins, secs, ms } = splitTimeComponents(seconds);
  return `${hours}:${mins}:${secs}.${ms}`;
}

export function formatCaptionsAsSrt(cues: CaptionCue[]): string {
  if (cues.length === 0) return '';
  return cues
    .map(
      (cue) =>
        `${cue.index}\n${formatSrtTimestamp(cue.startSec)} --> ${formatSrtTimestamp(cue.endSec)}\n${cue.text}`
    )
    .join('\n\n')
    .concat('\n');
}

export function formatCaptionsAsVtt(cues: CaptionCue[]): string {
  if (cues.length === 0) return 'WEBVTT\n';
  const body = cues
    .map(
      (cue) =>
        `${formatVttTimestamp(cue.startSec)} --> ${formatVttTimestamp(cue.endSec)}\n${cue.text}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clipCaptions(clips:import('./production').Clip[],hosts?:HostConfig[]):CaptionCue[]{
 return clips.flatMap(c=>{
   if(c.gap||!c.text.trim())return [];
   const name=hosts?.find(h=>h.role===c.role)?.name;
   return buildTimedCuesForTextSpan(c.text,c.start,c.end,name?name+': ':'');
 }).map((cue,i)=>({...cue,index:i+1}));
}
