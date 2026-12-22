export type StudioMode = 'podcast' | 'narrator';

export type AppView = 'studio' | 'library' | 'voices' | 'sitemap';

export type PodcastSubTab = 'dialogue' | 'source' | 'raw';

export type GeminiVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export type NarratorEngine = 'lite' | 'expressive';

export type SpeakerRole = 'A' | 'B';

export type ScriptTone =
  | 'conversational'
  | 'analytical'
  | 'newsbrief'
  | 'debate';

export type ScriptLength = 'short' | 'medium' | 'full';

export interface HostConfig {
  role: SpeakerRole;
  name: string;
  voice: GeminiVoice;
  stylePresetId: string;
  stylePrompt: string;
  avatarUrl: string;
}

export interface NarratorConfig {
  voice: GeminiVoice;
  engine: NarratorEngine;
  language: string;
  stylePresetId: string;
  stylePrompt: string;
}

export interface DialogueTurn {
  id: string;
  speaker: SpeakerRole;
  text: string;
}

export interface VoiceStylePreset {
  id: string;
  label: string;
  prompt: string;
  bestFor: 'podcast' | 'narrator' | 'both';
}

export interface VoiceProfile {
  id: GeminiVoice;
  name: GeminiVoice;
  temperament: string;
  register: string;
  description: string;
  bestFor: string;
  sampleLine: string;
  recommendedStyle: string;
}

export interface SampleTemplate {
  id: string;
  label: string;
  title: string;
  category: string;
  articleText: string;
  turns: Array<{ speaker: SpeakerRole; text: string }>;
  narratorStylePresetId: string;
}

export interface EpisodeRecord {
  id: string;
  title: string;
  mode: StudioMode;
  createdAt: string;
  updatedAt: string;
  sourceText: string;
  turns: DialogueTurn[];
  hosts: [HostConfig, HostConfig];
  narrator: NarratorConfig;
  wordCount: number;
  durationSeconds: number | null;
  hasAudio: boolean;
  engineUsed: string;
}

export interface ActiveAudioState {
  episodeId: string | null;
  title: string;
  mode: StudioMode;
  subtitle: string;
  audioUrl: string;
  wavBlob: Blob;
  durationSeconds: number;
  turnsSnapshot?: DialogueTurn[];
  hostsSnapshot?: [HostConfig, HostConfig];
  sourceSnapshot?: string;
}

export interface TurnTiming {
  id: string;
  speaker: SpeakerRole;
  startSec: number;
  endSec: number;
}
