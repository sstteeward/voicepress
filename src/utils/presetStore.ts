import type { AutosaveDraft, CastProfile, NarratorPreset } from '../types/studio';

const NARRATOR_PRESETS_KEY = 'voicepress.narrator_presets.v1';
const CAST_PROFILES_KEY = 'voicepress.cast_profiles.v1';
const AUTOSAVE_KEY = 'voicepress.autosave.v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function loadNarratorPresets(): NarratorPreset[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(NARRATOR_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveNarratorPresets(presets: NarratorPreset[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(NARRATOR_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Storage full. Changes may not persist.'}));
  }
}

export function loadCastProfiles(): CastProfile[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CAST_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            Array.isArray(item.hosts) &&
            item.hosts.length >= 2
        )
      : [];
  } catch {
    return [];
  }
}

export function saveCastProfiles(profiles: CastProfile[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(CAST_PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Storage full. Changes may not persist.'}));
  }
}

export function loadAutosaveDraft(): AutosaveDraft | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutosaveDraft;
    if (!parsed || typeof parsed.updatedAt !== 'string' || !Array.isArray(parsed.turns)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveAutosaveDraft(draft: AutosaveDraft): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(draft));
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Storage full. Changes may not persist.'}));
  }
}

export function clearAutosaveDraft(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}
