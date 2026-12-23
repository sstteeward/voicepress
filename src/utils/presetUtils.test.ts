import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCastProfile,
  createNarratorPreset,
  removeCastProfile,
  removeNarratorPreset,
  upsertCastProfile,
  upsertNarratorPreset,
} from './presetUtils';

test('narrator presets create, deduplicate by name, and delete cleanly', () => {
  const p1 = createNarratorPreset('Newsroom', {
    voice: 'Charon',
    engine: 'lite',
    language: 'en-US',
    stylePresetId: 'news',
    stylePrompt: 'Crisp briefing',
  });
  let list = upsertNarratorPreset([], p1);
  assert.equal(list.length, 1);

  // Case-insensitive replacement by name
  const p2 = createNarratorPreset('newsroom', {
    voice: 'Kore',
    engine: 'expressive',
    language: 'en-GB',
    stylePresetId: 'custom',
    stylePrompt: 'Calm BBC read',
  });
  list = upsertNarratorPreset(list, p2);
  assert.equal(list.length, 1);
  assert.equal(list[0].voice, 'Kore');

  list = removeNarratorPreset(list, p2.id);
  assert.equal(list.length, 0);
});

test('cast profiles clone hosts safely and support upsert/remove', () => {
  const hostA = {
    role: 'A' as const,
    name: 'Maya',
    voice: 'Kore' as const,
    stylePresetId: 'warm',
    stylePrompt: 'Warm lead',
    avatarUrl: '/a.png',
  };
  const hostB = {
    role: 'B' as const,
    name: 'Leo',
    voice: 'Puck' as const,
    stylePresetId: 'curious',
    stylePrompt: 'Curious co-host',
    avatarUrl: '/b.png',
  };
  const profile = createCastProfile('Morning Brief', [hostA, hostB], 'newsbrief', 'short', true);
  hostA.name = 'Changed';
  assert.equal(profile.hosts[0].name, 'Maya');

  let list = upsertCastProfile([], profile);
  assert.equal(list.length, 1);
  list = removeCastProfile(list, profile.id);
  assert.equal(list.length, 0);
});
