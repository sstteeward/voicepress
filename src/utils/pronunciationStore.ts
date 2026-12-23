import type { PronunciationRule } from '../types/studio';

const STORAGE_KEY = 'voicepress.pronunciations.v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function loadPronunciationRules(): PronunciationRule[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PronunciationRule =>
        item &&
        typeof item.id === 'string' &&
        typeof item.term === 'string' &&
        typeof item.pronunciation === 'string' &&
        typeof item.matchCase === 'boolean' &&
        typeof item.wholeWord === 'boolean' &&
        typeof item.enabled === 'boolean'
    );
  } catch {
    return [];
  }
}

export function savePronunciationRules(rules: PronunciationRule[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Storage full. Changes may not persist.'}));
  }
}
