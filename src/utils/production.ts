import { loadEpisodeAudio, saveEpisodeAudio } from './episodeStore';
import type { AutosaveDraft } from '../types/studio';
export function notify(message: string) {
  window.dispatchEvent(new CustomEvent('vp-message', { detail: message }));
}
export function report(error: unknown) {
  notify(error instanceof Error ? error.message : String(error));
}
export async function put(key: string, blob: Blob) {
  if (!(await saveEpisodeAudio(key, blob)))
    throw Error('Storage unavailable. Free space and retry before closing.');
}
export async function loadData<T>(key: string, fallback: T): Promise<T> {
  const blob = await loadEpisodeAudio(key);
  return blob ? JSON.parse(await blob.text()) : fallback;
}
export function saveData(key: string, data: unknown) {
  return put(key, new Blob([JSON.stringify(data)], { type: 'application/json' }));
}
let pending = Promise.resolve();
export function revision(id: string, draft: AutosaveDraft) {
  const snapshot: AutosaveDraft = {
    title: draft.title,
    mode: draft.mode,
    sourceText: draft.sourceText,
    hosts: draft.hosts,
    turns: draft.turns,
    narrator: draft.narrator,
    updatedAt: draft.updatedAt,
  };
  pending = pending
    .then(async () => {
      const key = 'history:' + id;
      const old = await loadData<AutosaveDraft[]>(key, []);
      const compare = (d: AutosaveDraft) => JSON.stringify({ ...d, updatedAt: null });
      if (!old.length || compare(old[0]) !== compare(snapshot))
        await saveData(key, [snapshot, ...old].slice(0, 50));
    })
    .catch(report);
  return pending;
}
export interface Clip {
  key: string;
  start: number;
  end: number;
  gain: number;
  text: string;
  role?: string;
  gap?: boolean;
}
export interface Mix {
  clips: Clip[];
  voice: number;
  music: number;
  offset: number;
  loop: boolean;
  duck: boolean;
  fadeIn: number;
  fadeOut: number;
  cross: number;
  bed?: string;
  name?: string;
}
export const defaults: Mix = {
  clips: [],
  voice: 1,
  music: 0.16,
  offset: 0,
  loop: true,
  duck: true,
  fadeIn: 0,
  fadeOut: 0,
  cross: 0,
};
export function split(clip: Clip, point: number) {
  if (point <= clip.start || point >= clip.end) throw Error('Choose a position inside the clip.');
  const words = clip.text.split(/\s+/);
  const i = Math.round((words.length * (point - clip.start)) / (clip.end - clip.start));
  return [
    { ...clip, end: point, text: words.slice(0, i).join(' ') },
    { ...clip, start: point, text: words.slice(i).join(' ') },
  ];
}
export function keepSpeech(samples: Float32Array, rate: number, threshold: number, minimum: number) {
  const ranges: number[][] = [];
  let start = 0,
    last = 0;
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) <= threshold) continue;
    if (i - last >= minimum * rate) {
      if (last > start) ranges.push([start / rate, last / rate + 0.06]);
      start = Math.max(0, i - Math.round(0.06 * rate));
    }
    last = i;
  }
  if (last > start)
    ranges.push([
      start / rate,
      samples.length - last >= minimum * rate ? last / rate + 0.06 : samples.length / rate,
    ]);
  return ranges;
}
export function mixAudio(m: Mix, tracks: Float32Array[], rate: number, bed?: Float32Array) {
  const lengths = tracks.map((x) => x.length);
  const overlaps = lengths.map((n, i) =>
    i ? Math.floor(Math.min(n / 2, lengths[i - 1] / 2, m.cross * rate)) : 0,
  );
  const frames = lengths.reduce((s, n, i) => s + n - overlaps[i], 0);
  if (!frames || frames > rate * 3600) throw Error('Choose between 1 frame and 60 minutes of audio.');
  const out = new Float32Array(frames);
  let cursor = 0;
  tracks.forEach((samples, i) => {
    cursor -= overlaps[i];
    for (let k = 0; k < samples.length; k++) {
      const gain = Math.min(1, k / (overlaps[i] || 1), (samples.length - k) / (overlaps[i + 1] || 1));
      out[cursor + k] += samples[k] * gain * m.voice * m.clips[i].gain;
    }
    cursor += samples.length;
  });
  let envelope = 0;
  for (let i = 0; i < frames; i++) {
    envelope = Math.max(Math.abs(out[i]), envelope * 0.9995);
    const j = i + Math.round(m.offset * rate);
    const music = bed?.length ? bed[m.loop ? j % bed.length : j] || 0 : 0;
    const sum = out[i] + music * m.music * (m.duck ? 1 - 0.7 * Math.min(1, envelope * 15) : 1);
    out[i] = sum * Math.min(1, i / (m.fadeIn * rate || 1), (frames - i) / (m.fadeOut * rate || 1));
  }
  return out;
}

// Attribute half of each crossfade to each adjacent caption, without overlap.
export function mixCuts(clips: Clip[], cross: number) {
  let start = 0;
  const lengths = clips.map((x) => x.end - x.start);
  return clips.map((clip, i) => {
    const overlap = (j: number) => Math.min(cross, lengths[i] / 2, (lengths[j] || 0) / 2);
    const end = start + lengths[i] - (overlap(i - 1) + overlap(i + 1)) / 2;
    const cut = { ...clip, start, end, key: '', gain: 1 };
    start = end;
    return cut;
  });
}
