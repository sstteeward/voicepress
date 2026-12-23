import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import type { EpisodeRecord, AudioTakeRecord } from '../types/studio';
import { assetKeys, deleteEpisodeAudio, loadEpisodeAudio } from './episodeStore';
import { put, type Mix } from './production';
import { triggerFileDownload } from './audioUtils';
import { sanitizeExportFilename } from './scriptUtils';

const limit = 256 * 1024 * 1024;
type Manifest = {
  version: number;
  projects: EpisodeRecord[];
  takes: AudioTakeRecord[];
  assets: string[];
  prefs: Record<string, string>;
};
const settings = ['pronunciations.v1', 'narrator_presets.v1', 'cast_profiles.v1', 'stars', 'theme'];
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid or incomplete Voicepress archive. Nothing was replaced.');
}
function belongs(key: string, projects: EpisodeRecord[], takes: AudioTakeRecord[]) {
  return (
    projects.some(
      (p) => key === p.id || key === 'history:' + p.id || key.startsWith('edit:' + p.id + ':'),
    ) || takes.some((t) => key === 'take:' + t.id)
  );
}
async function collect(projects: EpisodeRecord[], all: AudioTakeRecord[], library: boolean) {
  const takes = all.filter((t) => projects.some((p) => p.id === t.episodeId));
  const assets = (await assetKeys()).filter((k) => belongs(k, projects, takes));
  const prefs: Record<string, string> = {};
  for (const name of settings) {
    const value = localStorage.getItem('voicepress.' + name);
    if (value && (library || name === 'pronunciations.v1')) prefs[name] = value;
  }
  const manifest = { version: 1, projects, takes, assets, prefs };
  validate(manifest);
  const files: Record<string, Uint8Array> = { 'manifest.json': strToU8(JSON.stringify(manifest)) };
  let bytes = 0;
  for (const [i, key] of assets.entries()) {
    const blob = await loadEpisodeAudio(key);
    check(blob);
    if ((bytes += blob.size) > limit - 1024 * 1024)
      throw Error('Archive exceeds 256 MB. Back up smaller projects separately.');
    files['assets/' + i] = new Uint8Array(await blob.arrayBuffer());
  }
  return files;
}
export async function backup(projects: EpisodeRecord[], takes: AudioTakeRecord[], library: boolean) {
  const files = await collect(projects, takes, library);
  const name = library
    ? 'Voicepress library'
    : sanitizeExportFilename(projects[0].title, 'wav').slice(0, -4);
  triggerFileDownload(new Blob([zipSync(files, { level: 0 }).slice().buffer]), name + '.voicepress');
}
export function validate(m: Manifest) {
  check(
    m.version === 1 && Array.isArray(m.projects) && Array.isArray(m.takes) && Array.isArray(m.assets),
  );
  const records = [...m.projects, ...m.takes];
  check(
    new Set(records.map((x) => x.id)).size === records.length &&
      records.every(
        (x) =>
          typeof x.id === 'string' &&
          !['history', 'edit', 'take', 'batch', 'original', 'queue', 'mix', 'cuts', 'legacy'].includes(
            x.id,
          ),
      ),
  );
  check(m.assets.length <= 4999 && new Set(m.assets).size === m.assets.length);
  const validVoice = (h: EpisodeRecord['narrator'] | EpisodeRecord['hosts'][number]) =>
    ['Kore', 'Charon', 'Zephyr', 'Puck', 'Fenrir'].includes(h.voice) &&
    typeof h.stylePrompt === 'string' &&
    (h.language === undefined || typeof h.language === 'string') &&
    (h.speed === undefined || (Number.isFinite(h.speed) && h.speed >= 0.5 && h.speed <= 2)) &&
    (h.pitch === undefined || (Number.isFinite(h.pitch) && Math.abs(h.pitch) <= 6));
  for (const p of m.projects) {
    check(
      /^[\w-]+$/.test(p.id) &&
        typeof p.title === 'string' &&
        typeof p.sourceText === 'string' &&
        ['podcast', 'narrator'].includes(p.mode),
    );
    check(
      Array.isArray(p.hosts) &&
        p.hosts.length >= 2 &&
        p.hosts.every(
          (h) =>
            typeof h.name === 'string' &&
            typeof h.stylePrompt === 'string' &&
            typeof h.role === 'string',
        ),
    );
    check(
      typeof p.narrator?.stylePrompt === 'string' &&
        Array.isArray(p.turns) &&
        p.turns.every((t) => typeof t.text === 'string' && p.hosts.some((h) => h.role === t.speaker)),
    );
    check(validVoice(p.narrator) && p.hosts.every(validVoice) && p.hosts.length <= 12);
    check(!p.folder || typeof p.folder === 'string');
    check(!p.hasAudio || m.assets.includes(p.id));
    check(!p.tags || (Array.isArray(p.tags) && p.tags.every((t) => typeof t === 'string')));
  }
  check(
    m.takes.every(
      (t) =>
        /^[\w-]+$/.test(t.id) &&
        m.projects.some((p) => p.id === t.episodeId) &&
        m.assets.includes('take:' + t.id),
    ),
  );
  check(m.assets.every((k) => typeof k === 'string' && belongs(k, m.projects, m.takes)));
}
export async function restore(
  input: File | EpisodeRecord,
  episodes: EpisodeRecord[],
  all: AudioTakeRecord[],
) {
  let files: Record<string, Uint8Array>;
  const duplicate = !(input instanceof File);
  if (duplicate) files = await collect([input], all, false);
  else {
    if (input.size > limit) throw Error('Archives must be under 256 MB.');
    let bytes = 0,
      count = 0;
    files = unzipSync(new Uint8Array(await input.arrayBuffer()), {
      filter: (f) => {
        check(
          ++count <= 5000 &&
            (bytes += f.originalSize) <= limit &&
            f.compression === 0 &&
            /^(manifest\.json|assets\/\d+)$/.test(f.name),
        );
        return true;
      },
    });
  }
  const m: Manifest = JSON.parse(strFromU8(files['manifest.json']));
  validate(m);
  const ids = new Map<string, string>();
  for (const x of [...m.projects, ...m.takes]) ids.set(x.id, crypto.randomUUID());
  const id = (old: string) => ids.get(old)!;
  const projects = m.projects.map((p) => ({
    ...p,
    id: id(p.id),
    title: p.title + (duplicate ? ' (copy)' : ''),
  }));
  const takes = m.takes.map((t) => ({ ...t, id: id(t.id), episodeId: id(t.episodeId) }));
  const remap = (key: string) => {
    const parts = key.split(':');
    if (parts.length === 1) return id(key);
    parts[1] = id(parts[1]);
    if (parts[0] === 'edit' && parts[2] !== 'batch') parts[2] = ids.get(parts[2]) ?? parts[2];
    return parts.join(':');
  };
  const writes = new Map<string, Blob>();
  m.assets.forEach((key, i) => {
    let data = files['assets/' + i];
    check(data);
    if (key.endsWith(':mix') || key.endsWith(':cuts')) {
      const value = JSON.parse(strFromU8(data));
      const mix: Mix = Array.isArray(value) ? { clips: value } : value;
      if (!Array.isArray(value))
        check(
          [mix.voice, mix.music, mix.cross, mix.fadeIn, mix.fadeOut, mix.offset].every(
            (x) => Number.isFinite(x) && x >= 0 && x <= 120,
          ),
        );
      check(Array.isArray(mix.clips) && mix.clips.length <= 5000);
      for (const clip of mix.clips) {
        check(
          Number.isFinite(clip.start) &&
            clip.start >= 0 &&
            clip.end > clip.start &&
            Number.isFinite(clip.end),
        );
        check(clip.end <= 3600 && Number.isFinite(clip.gain) && typeof clip.text === 'string');
        if (clip.key) {
          check(m.assets.includes(clip.key));
          clip.key = remap(clip.key);
        }
      }
      if (mix.bed) {
        check(m.assets.includes(mix.bed));
        mix.bed = remap(mix.bed);
      }
      data = strToU8(JSON.stringify(value));
    }
    writes.set(
      remap(key),
      new Blob([data.slice().buffer], { type: /^(take:|[\w-]+$)/.test(key) ? 'audio/wav' : '' }),
    );
  });
  const previous = new Map<string, string | null>();
  function store(k: string, v: string) {
    const key = 'voicepress.' + k;
    previous.set(key, localStorage.getItem(key));
    localStorage.setItem(key, v);
  }
  try {
    for (const [k, v] of writes) await put(k, v);
    store('episodes.v1', JSON.stringify([...projects, ...episodes]));
    store('takes.v1', JSON.stringify([...takes, ...all]));
    if (!duplicate)
      for (const k of settings) {
        const raw = m.prefs?.[k];
        if (!raw) continue;
        const existing = localStorage.getItem('voicepress.' + k);
        if (k === 'theme') {
          if (!existing && ['light', 'dark', 'system'].includes(raw)) store(k, raw);
          continue;
        }
        const current = JSON.parse(existing || '[]'),
          incoming = JSON.parse(raw);
        check(
          Array.isArray(incoming) &&
            incoming.every((x) =>
              k === 'stars'
                ? typeof x === 'string'
                : x &&
                  typeof x.id === 'string' &&
                  (k === 'pronunciations.v1'
                    ? typeof x.term === 'string' && typeof x.pronunciation === 'string'
                    : typeof x.name === 'string' &&
                      (k !== 'cast_profiles.v1' ||
                        (Array.isArray(x.hosts) &&
                          x.hosts.length >= 2 &&
                          x.hosts.every((h: { name: string }) => typeof h.name === 'string')))),
            ),
        );
        store(
          k,
          JSON.stringify([
            ...current,
            ...incoming.filter(
              (x) => !current.some((y: { id: string }) => (k === 'stars' ? x === y : x.id === y.id)),
            ),
          ]),
        );
      }
  } catch (err) {
    for (const [k, v] of previous) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    await Promise.all([...writes.keys()].map(deleteEpisodeAudio));
    throw err;
  }
  return { projects, takes };
}
