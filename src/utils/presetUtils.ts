import type {
  CastProfile,
  HostConfig,
  NarratorConfig,
  NarratorPreset,
  ScriptLength,
  ScriptTone,
} from '../types/studio';

export const MAX_SAVED_PRESETS = 16;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createNarratorPreset(
  name: string,
  narrator: NarratorConfig
): NarratorPreset {
  return {
    id: makeId('np'),
    name: name.trim().slice(0, 48) || `${narrator.voice} preset`,
    voice: narrator.voice,
    engine: narrator.engine,
    language: narrator.language,
    stylePresetId: narrator.stylePresetId,
    stylePrompt: narrator.stylePrompt.trim(),
    createdAt: new Date().toISOString(),
  };
}

export function upsertNarratorPreset(
  list: NarratorPreset[],
  preset: NarratorPreset
): NarratorPreset[] {
  const deduped = list.filter(
    (item) => item.id !== preset.id && item.name.toLowerCase() !== preset.name.toLowerCase()
  );
  return [preset, ...deduped].slice(0, MAX_SAVED_PRESETS);
}

export function removeNarratorPreset(
  list: NarratorPreset[],
  id: string
): NarratorPreset[] {
  return list.filter((item) => item.id !== id);
}

export function createCastProfile(
  name: string,
  hosts: [HostConfig, HostConfig],
  scriptTone: ScriptTone,
  scriptLength: ScriptLength,
  includeCues: boolean
): CastProfile {
  return {
    id: makeId('cp'),
    name: name.trim().slice(0, 48) || `${hosts[0].name} & ${hosts[1].name}`,
    hosts: [
      { ...hosts[0] },
      { ...hosts[1] },
    ],
    scriptTone,
    scriptLength,
    includeCues,
    createdAt: new Date().toISOString(),
  };
}

export function upsertCastProfile(
  list: CastProfile[],
  profile: CastProfile
): CastProfile[] {
  const deduped = list.filter(
    (item) => item.id !== profile.id && item.name.toLowerCase() !== profile.name.toLowerCase()
  );
  return [profile, ...deduped].slice(0, MAX_SAVED_PRESETS);
}

export function removeCastProfile(
  list: CastProfile[],
  id: string
): CastProfile[] {
  return list.filter((item) => item.id !== id);
}
