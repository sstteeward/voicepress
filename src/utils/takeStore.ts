import type { AudioTakeRecord } from '../types/studio';
import {
  deleteEpisodeAudio,
  loadEpisodeAudio,
  saveEpisodeAudio,
} from './episodeStore';

const TAKES_METADATA_KEY = 'voicepress.takes.v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function takeBlobKey(takeId: string): string {
  return `take:${takeId}`;
}

export function loadTakes(): AudioTakeRecord[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(TAKES_METADATA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AudioTakeRecord =>
        item &&
        typeof item.id === 'string' &&
        typeof item.episodeId === 'string' &&
        typeof item.takeNumber === 'number'
    );
  } catch {
    return [];
  }
}

export function saveTakes(takes: AudioTakeRecord[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(TAKES_METADATA_KEY, JSON.stringify(takes));
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Storage full. Changes may not persist.'}));
  }
}

export function saveTakeAudio(takeId: string, blob: Blob): Promise<boolean> {
  return saveEpisodeAudio(takeBlobKey(takeId), blob);
}

export function loadTakeAudio(takeId: string): Promise<Blob | null> {
  return loadEpisodeAudio(takeBlobKey(takeId));
}

export function deleteTakeAudio(takeId: string): Promise<void> {
  return deleteEpisodeAudio(takeBlobKey(takeId));
}
