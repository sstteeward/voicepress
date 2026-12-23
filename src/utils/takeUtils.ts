import type {
  AudioTakeRecord,
  DialogueTurn,
  HostConfig,
  StudioMode,
} from '../types/studio';

export const MAX_TAKES_PER_EPISODE = 6;

let takeCounter = 0;

export function createTakeId(): string {
  takeCounter += 1;
  return `take-${Date.now().toString(36)}-${takeCounter}`;
}

export function getEpisodeTakes(
  allTakes: AudioTakeRecord[],
  episodeId: string | null
): AudioTakeRecord[] {
  if (!episodeId) return [];
  return allTakes
    .filter((t) => t.episodeId === episodeId)
    .sort((a, b) => b.takeNumber - a.takeNumber);
}

export function nextTakeNumber(
  allTakes: AudioTakeRecord[],
  episodeId: string
): number {
  const existing = allTakes.filter((t) => t.episodeId === episodeId);
  if (existing.length === 0) return 1;
  return Math.max(...existing.map((t) => t.takeNumber)) + 1;
}

export function createAudioTakeRecord(params: {
  episodeId: string;
  existingTakes: AudioTakeRecord[];
  mode: StudioMode;
  voiceSummary: string;
  styleSummary: string;
  language: string;
  engineUsed: string;
  durationSeconds?: number;
  sourceSnapshot?: string;
  turnsSnapshot?: DialogueTurn[];
  hostsSnapshot?: [HostConfig, HostConfig];
  isMaster?: boolean;
}): AudioTakeRecord {
  const takeNumber = nextTakeNumber(params.existingTakes, params.episodeId);
  return {
    id: createTakeId(),
    episodeId: params.episodeId,
    takeNumber,
    createdAt: new Date().toISOString(),
    mode: params.mode,
    voiceSummary: params.voiceSummary,
    styleSummary: params.styleSummary.trim().slice(0, 140),
    language: params.language,
    engineUsed: params.engineUsed,
    durationSeconds: params.durationSeconds ?? 0,
    isMaster: params.isMaster ?? true,
    sourceSnapshot: params.sourceSnapshot,
    turnsSnapshot: params.turnsSnapshot,
    hostsSnapshot: params.hostsSnapshot,
  };
}

/**
 * Adds a new take for an episode, marks it as master when requested,
 * and prunes oldest non-master takes beyond MAX_TAKES_PER_EPISODE.
 */
export function addTakeAndPrune(
  allTakes: AudioTakeRecord[],
  newTake: AudioTakeRecord,
  maxPerEpisode = MAX_TAKES_PER_EPISODE
): { nextTakes: AudioTakeRecord[]; prunedIds: string[] } {
  const updated = allTakes.map((t) =>
    newTake.isMaster && t.episodeId === newTake.episodeId && t.isMaster
      ? { ...t, isMaster: false }
      : t
  );

  const combined = [newTake, ...updated];
  const forEpisode = combined
    .filter((t) => t.episodeId === newTake.episodeId)
    .sort((a, b) => b.takeNumber - a.takeNumber);

  const prunedIds: string[] = [];
  if (forEpisode.length > maxPerEpisode) {
    // Keep newest takes and always keep the master take
    const candidatesToDrop = [...forEpisode]
      .reverse()
      .filter((t) => !t.isMaster && t.id !== newTake.id);

    let excess = forEpisode.length - maxPerEpisode;
    for (const candidate of candidatesToDrop) {
      if (excess <= 0) break;
      prunedIds.push(candidate.id);
      excess -= 1;
    }
  }

  const prunedSet = new Set(prunedIds);
  const nextTakes = combined.filter((t) => !prunedSet.has(t.id));
  return { nextTakes, prunedIds };
}

export function promoteTakeAsMaster(
  allTakes: AudioTakeRecord[],
  episodeId: string,
  takeId: string
): AudioTakeRecord[] {
  return allTakes.map((t) => {
    if (t.episodeId !== episodeId) return t;
    return { ...t, isMaster: t.id === takeId };
  });
}

export function removeTake(
  allTakes: AudioTakeRecord[],
  takeId: string
): { nextTakes: AudioTakeRecord[]; promotedMaster: AudioTakeRecord | null } {
  const target = allTakes.find((t) => t.id === takeId);
  if (!target) {
    return { nextTakes: allTakes, promotedMaster: null };
  }

  const remaining = allTakes.filter((t) => t.id !== takeId);
  if (!target.isMaster) {
    return { nextTakes: remaining, promotedMaster: null };
  }

  const sameEpisode = remaining
    .filter((t) => t.episodeId === target.episodeId)
    .sort((a, b) => b.takeNumber - a.takeNumber);
  if (sameEpisode.length === 0) {
    return { nextTakes: remaining, promotedMaster: null };
  }

  const nextMaster = { ...sameEpisode[0], isMaster: true };
  return {
    nextTakes: remaining.map((t) => (t.id === nextMaster.id ? nextMaster : t)),
    promotedMaster: nextMaster,
  };
}

export function removeTakesForEpisode(
  allTakes: AudioTakeRecord[],
  episodeId: string
): { nextTakes: AudioTakeRecord[]; removedIds: string[] } {
  const removedIds: string[] = [];
  const nextTakes: AudioTakeRecord[] = [];
  for (const take of allTakes) {
    if (take.episodeId === episodeId) {
      removedIds.push(take.id);
    } else {
      nextTakes.push(take);
    }
  }
  return { nextTakes, removedIds };
}

/**
 * Picks a sensible default A/B comparison pair:
 * A = previous take (or master if different), B = newest take.
 */
export function resolveComparePair(
  episodeTakes: AudioTakeRecord[],
  preferredA?: string | null,
  preferredB?: string | null
): [AudioTakeRecord | null, AudioTakeRecord | null] {
  if (episodeTakes.length === 0) return [null, null];
  if (episodeTakes.length === 1) return [episodeTakes[0], null];

  const sorted = [...episodeTakes].sort((a, b) => b.takeNumber - a.takeNumber);
  const findById = (id?: string | null) =>
    id ? sorted.find((t) => t.id === id) ?? null : null;

  let b = findById(preferredB) ?? sorted[0];
  let a =
    findById(preferredA) ??
    sorted.find((t) => t.id !== b.id && t.isMaster) ??
    sorted.find((t) => t.id !== b.id) ??
    null;

  if (a && a.id === b.id) {
    a = sorted.find((t) => t.id !== b.id) ?? null;
  }

  return [a, b];
}

export function formatTakeTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}
