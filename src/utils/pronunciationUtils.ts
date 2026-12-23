import type { PronunciationRule } from '../types/studio';

export const MIN_PAUSE_SECONDS = 0.1;
export const MAX_PAUSE_SECONDS = 10;
export const MAX_TOTAL_PAUSE_SECONDS = 30;
export const MAX_PAUSE_SEGMENTS = 12;

export const PAUSE_PRESETS = [0.5, 1, 1.5, 2] as const;

export const PAUSE_TOKEN_SOURCE = '\\[pause\\s+(\\d+(?:\\.\\d+)?)s?\\]';

export function clampPauseSeconds(raw: number): number {
  if (!Number.isFinite(raw)) return 0.5;
  const clamped = Math.min(MAX_PAUSE_SECONDS, Math.max(MIN_PAUSE_SECONDS, raw));
  return Math.round(clamped * 10) / 10;
}

export function formatPauseSeconds(seconds: number): string {
  const safe = clampPauseSeconds(seconds);
  return Number.isInteger(safe) ? `${safe}.0s` : `${safe}s`;
}

export function formatPauseToken(seconds: number): string {
  const safe = clampPauseSeconds(seconds);
  return `[pause ${safe}s]`;
}

export function parsePauseToken(token: string): number | null {
  const match = token.match(/^\[pause\s+(\d+(?:\.\d+)?)s?\]$/i);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return clampPauseSeconds(value);
}

export function countPauseTokens(text: string): number {
  const regex = new RegExp(PAUSE_TOKEN_SOURCE, 'gi');
  let count = 0;
  while (regex.exec(text) !== null) {
    count += 1;
  }
  return count;
}

export function sumPauseSeconds(text: string): number {
  const regex = new RegExp(PAUSE_TOKEN_SOURCE, 'gi');
  let total = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const value = Number.parseFloat(match[1]);
    if (Number.isFinite(value) && value > 0) {
      total += clampPauseSeconds(value);
    }
  }
  return Math.round(total * 10) / 10;
}

export type PauseSegment =
  | { type: 'text'; text: string }
  | { type: 'pause'; seconds: number };

/**
 * Splits a narration script into ordered text and silence segments,
 * merging consecutive pauses and enforcing safe total pause limits.
 */
export function splitTextByPauses(text: string): PauseSegment[] {
  const regex = new RegExp(PAUSE_TOKEN_SOURCE, 'gi');
  const rawSegments: PauseSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const before = text.slice(lastIndex, match.index).trim();
    if (before) {
      rawSegments.push({ type: 'text', text: before });
    }
    const seconds = clampPauseSeconds(Number.parseFloat(match[1]));
    rawSegments.push({ type: 'pause', seconds });
    lastIndex = match.index + match[0].length;
  }

  const trailing = text.slice(lastIndex).trim();
  if (trailing) {
    rawSegments.push({ type: 'text', text: trailing });
  }

  // Merge adjacent pauses and adjacent text segments, clamping total silence
  const merged: PauseSegment[] = [];
  let remainingSilence = MAX_TOTAL_PAUSE_SECONDS;

  for (const seg of rawSegments) {
    const prev = merged[merged.length - 1];
    if (seg.type === 'pause') {
      const allowed = Math.min(seg.seconds, remainingSilence);
      if (allowed <= 0) continue;
      remainingSilence = Math.round((remainingSilence - allowed) * 10) / 10;
      if (prev && prev.type === 'pause') {
        prev.seconds = Math.round((prev.seconds + allowed) * 10) / 10;
      } else {
        merged.push({ type: 'pause', seconds: Math.round(allowed * 10) / 10 });
      }
    } else {
      if (prev && prev.type === 'text') {
        prev.text = `${prev.text} ${seg.text}`.trim();
      } else {
        merged.push({ type: 'text', text: seg.text });
      }
    }
  }

  return merged;
}

/**
 * Converts [pause Xs] tokens into natural rhythm markers for single-pass
 * multi-speaker dialogue synthesis.
 */
export function convertPausesForDialogue(text: string): {
  text: string;
  pauseCount: number;
  totalPauseSeconds: number;
} {
  let pauseCount = 0;
  let totalPauseSeconds = 0;
  const regex = new RegExp(PAUSE_TOKEN_SOURCE, 'gi');
  const next = text.replace(regex, (_full, rawSec: string) => {
    const sec = clampPauseSeconds(Number.parseFloat(rawSec));
    pauseCount += 1;
    totalPauseSeconds += sec;
    if (sec <= 0.6) return '...';
    if (sec <= 1.4) return '... ...';
    return '... <breath> ...';
  });
  return {
    text: next.replace(/[ \t]{2,}/g, ' ').trim(),
    pauseCount,
    totalPauseSeconds: Math.round(totalPauseSeconds * 10) / 10,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRuleRegex(rule: PronunciationRule): RegExp | null {
  const term = rule.term.trim();
  if (!term) return null;
  const escaped = escapeRegExp(term);
  const startsWithWord = /[A-Za-z0-9_]/.test(term[0]);
  const endsWithWord = /[A-Za-z0-9_]/.test(term[term.length - 1]);
  const prefix = rule.wholeWord && startsWithWord ? '(?<![A-Za-z0-9_])' : '';
  const suffix = rule.wholeWord && endsWithWord ? '(?![A-Za-z0-9_])' : '';
  const flags = rule.matchCase ? 'g' : 'gi';
  return new RegExp(`${prefix}${escaped}${suffix}`, flags);
}

/**
 * Protects inline tags (<breath>, [pause 1s], |yeah|) from accidental
 * pronunciation replacement by partitioning around them.
 */
const PROTECTED_TAG_REGEX =
  /(\[pause\s+\d+(?:\.\d+)?s?\]|<[a-z]+>|\|[^|]+\|)/gi;

export interface AppliedPronunciationResult {
  output: string;
  appliedCount: number;
  matchedRuleIds: string[];
}

export function applyPronunciationRules(
  text: string,
  rules: PronunciationRule[]
): AppliedPronunciationResult {
  const activeRules = rules
    .filter((r) => r.enabled && r.term.trim() && r.pronunciation.trim())
    .sort((a, b) => b.term.trim().length - a.term.trim().length);

  if (activeRules.length === 0 || !text) {
    return { output: text, appliedCount: 0, matchedRuleIds: [] };
  }

  let appliedCount = 0;
  const matchedSet = new Set<string>();

  const parts = text.split(PROTECTED_TAG_REGEX);
  const rebuilt = parts.map((part, index) => {
    // Odd indexes are protected tags captured by the regex group
    if (index % 2 === 1) return part;
    if (!part) return part;

    // Single-pass combined regex prevents cascading replacement of one rule's output
    const patterns: string[] = [];
    const ruleByGroup: PronunciationRule[] = [];

    for (const rule of activeRules) {
      const term = rule.term.trim();
      const escaped = escapeRegExp(term);
      const startsWithWord = /[A-Za-z0-9_]/.test(term[0]);
      const endsWithWord = /[A-Za-z0-9_]/.test(term[term.length - 1]);
      const prefix = rule.wholeWord && startsWithWord ? '(?<![A-Za-z0-9_])' : '';
      const suffix = rule.wholeWord && endsWithWord ? '(?![A-Za-z0-9_])' : '';
      patterns.push(`(${prefix}${escaped}${suffix})`);
      ruleByGroup.push(rule);
    }

    // Use case-insensitive matching globally, then enforce matchCase per rule
    const combined = new RegExp(patterns.join('|'), 'gi');
    return part.replace(combined, (...args) => {
      const fullMatch = args[0] as string;
      const groups = args.slice(1, 1 + ruleByGroup.length) as Array<string | undefined>;
      const groupIdx = groups.findIndex((g) => g !== undefined);
      if (groupIdx === -1) return fullMatch;
      const rule = ruleByGroup[groupIdx];
      if (rule.matchCase && fullMatch !== rule.term.trim()) {
        return fullMatch;
      }
      appliedCount += 1;
      matchedSet.add(rule.id);
      return rule.pronunciation.trim();
    });
  });

  return {
    output: rebuilt.join(''),
    appliedCount,
    matchedRuleIds: Array.from(matchedSet),
  };
}

export function countRuleMatches(
  text: string,
  rules: PronunciationRule[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  if (!text || rules.length === 0) return counts;

  const plainParts = text
    .split(PROTECTED_TAG_REGEX)
    .filter((_, idx) => idx % 2 === 0);
  const plainText = plainParts.join(' ');

  for (const rule of rules) {
    const regex = buildRuleRegex(rule);
    if (!regex) {
      counts[rule.id] = 0;
      continue;
    }
    let count = 0;
    while (regex.exec(plainText) !== null) {
      count += 1;
    }
    counts[rule.id] = count;
  }

  return counts;
}

export type ProofToken =
  | { type: 'text'; value: string }
  | { type: 'pause'; raw: string; seconds: number }
  | { type: 'cue'; value: string }
  | { type: 'pronunciation'; original: string; spokenAs: string; ruleId: string };

/**
 * Tokenizes a paragraph into rich editorial preview tokens for Reading Proof
 * so users can inspect pauses, vocal cues, and active pronunciation overrides.
 */
export function tokenizeForReadingProof(
  text: string,
  rules: PronunciationRule[]
): ProofToken[] {
  if (!text) return [];
  const activeRules = rules
    .filter((r) => r.enabled && r.term.trim() && r.pronunciation.trim())
    .sort((a, b) => b.term.trim().length - a.term.trim().length);

  const tokens: ProofToken[] = [];
  const tagParts = text.split(PROTECTED_TAG_REGEX);

  for (let i = 0; i < tagParts.length; i += 1) {
    const part = tagParts[i];
    if (!part) continue;

    if (i % 2 === 1) {
      const pauseSec = parsePauseToken(part);
      if (pauseSec !== null) {
        tokens.push({ type: 'pause', raw: part, seconds: pauseSec });
      } else {
        tokens.push({ type: 'cue', value: part });
      }
      continue;
    }

    if (activeRules.length === 0) {
      tokens.push({ type: 'text', value: part });
      continue;
    }

    const patterns: string[] = [];
    const ruleByGroup: PronunciationRule[] = [];
    for (const rule of activeRules) {
      const term = rule.term.trim();
      const escaped = escapeRegExp(term);
      const startsWithWord = /[A-Za-z0-9_]/.test(term[0]);
      const endsWithWord = /[A-Za-z0-9_]/.test(term[term.length - 1]);
      const prefix = rule.wholeWord && startsWithWord ? '(?<![A-Za-z0-9_])' : '';
      const suffix = rule.wholeWord && endsWithWord ? '(?![A-Za-z0-9_])' : '';
      patterns.push(`(${prefix}${escaped}${suffix})`);
      ruleByGroup.push(rule);
    }

    const combined = new RegExp(patterns.join('|'), 'gi');
    let lastIdx = 0;
    let match: RegExpExecArray | null;

    while ((match = combined.exec(part)) !== null) {
      const fullMatch = match[0];
      const groupIdx = match
        .slice(1, 1 + ruleByGroup.length)
        .findIndex((g) => g !== undefined);
      const rule = groupIdx >= 0 ? ruleByGroup[groupIdx] : null;
      if (!rule || (rule.matchCase && fullMatch !== rule.term.trim())) {
        continue;
      }
      if (match.index > lastIdx) {
        tokens.push({ type: 'text', value: part.slice(lastIdx, match.index) });
      }
      tokens.push({
        type: 'pronunciation',
        original: fullMatch,
        spokenAs: rule.pronunciation.trim(),
        ruleId: rule.id,
      });
      lastIdx = match.index + fullMatch.length;
    }

    if (lastIdx < part.length) {
      tokens.push({ type: 'text', value: part.slice(lastIdx) });
    }
  }

  return tokens;
}

let ruleIdCounter = 0;
export function createPronunciationRuleId(): string {
  ruleIdCounter += 1;
  return `pron-${Date.now().toString(36)}-${ruleIdCounter}`;
}

export const PRONUNCIATION_SUGGESTIONS: Array<{
  term: string;
  pronunciation: string;
}> = [
  { term: 'API', pronunciation: 'A P I' },
  { term: 'SQL', pronunciation: 'sequel' },
  { term: 'GIF', pronunciation: 'jif' },
];
