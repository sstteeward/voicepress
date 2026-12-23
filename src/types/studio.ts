export type StudioMode = 'podcast' | 'narrator';

export type AppView = 'studio' | 'library' | 'voices' | 'sitemap';

export type PodcastSubTab = 'dialogue' | 'source' | 'raw';

export type GeminiVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export type NarratorEngine = 'lite' | 'expressive';

export type SpeakerRole = string;
export interface Delivery {
  emotion?: string;
  speed?: number;
  pitch?: number;
}

export type ScriptTone = 'conversational' | 'analytical' | 'newsbrief' | 'debate';

export type ScriptLength = 'short' | 'medium' | 'full';

export interface HostConfig extends Delivery {
  language?: string;
  role: SpeakerRole;
  name: string;
  voice: GeminiVoice;
  stylePresetId: string;
  stylePrompt: string;
  avatarUrl: string;
}

export interface NarratorConfig extends Delivery {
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
  favorite?: boolean;
  folder?: string;
  tags?: string[];
  opened?: number;
  id: string;
  title: string;
  mode: StudioMode;
  createdAt: string;
  updatedAt: string;
  sourceText: string;
  turns: DialogueTurn[];
  hosts: HostConfig[];
  narrator: NarratorConfig;
  wordCount: number;
  durationSeconds: number | null;
  hasAudio: boolean;
  engineUsed: string;
}

export interface ActiveAudioState {
  episodeId: string | null;
  takeId?: string | null;
  title: string;
  mode: StudioMode;
  subtitle: string;
  audioUrl: string;
  wavBlob: Blob;
  durationSeconds: number;
  turnsSnapshot?: DialogueTurn[];
  hostsSnapshot?: HostConfig[];
  sourceSnapshot?: string;
}

export interface TurnTiming {
  id: string;
  speaker: SpeakerRole;
  startSec: number;
  endSec: number;
}

export interface PronunciationRule {
  id: string;
  term: string;
  pronunciation: string;
  matchCase: boolean;
  wholeWord: boolean;
  enabled: boolean;
}

export interface AudioTakeRecord {
  id: string;
  episodeId: string;
  takeNumber: number;
  createdAt: string;
  mode: StudioMode;
  voiceSummary: string;
  styleSummary: string;
  language: string;
  engineUsed: string;
  durationSeconds: number;
  isMaster: boolean;
  sourceSnapshot?: string;
  turnsSnapshot?: DialogueTurn[];
  hostsSnapshot?: HostConfig[];
}

export type AudioBedId = 'none' | 'warm-pad' | 'soft-pulse' | 'quiet-drone';

export interface AudioPolishSettings {
  bedId: AudioBedId;
  bedVolume: number; // 0.04 .. 0.30
  autoDuck: boolean;
  fadeInSec: number; // 0 .. 4
  fadeOutSec: number; // 0 .. 5
  normalizeLoudness: boolean;
}

export interface NarratorPreset extends Delivery {
  id: string;
  name: string;
  voice: GeminiVoice;
  engine: NarratorEngine;
  language: string;
  stylePresetId: string;
  stylePrompt: string;
  createdAt: string;
}

export interface CastProfile {
  id: string;
  name: string;
  hosts: HostConfig[];
  scriptTone: ScriptTone;
  scriptLength: ScriptLength;
  includeCues: boolean;
  createdAt: string;
}

export type ChapterStatus = 'idle' | 'queued' | 'generating' | 'done' | 'error';

export interface ChapterItem {
  id: string;
  title: string;
  text: string;
  status: ChapterStatus;
  error?: string;
  durationSeconds?: number;
}

export interface AutosaveDraft {
  mode: StudioMode;
  title: string;
  sourceText: string;
  turns: DialogueTurn[];
  hosts: HostConfig[];
  narrator: NarratorConfig;
  updatedAt: string;
}
