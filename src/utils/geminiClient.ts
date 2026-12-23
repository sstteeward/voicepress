import type {
  DialogueTurn,
  GeminiVoice,
  HostConfig,
  NarratorEngine,
  ScriptLength,
  ScriptTone,
  SpeakerRole,
} from '../types/studio';

export interface ConvertScriptResponse {
  title: string;
  turns: Array<{ speaker: SpeakerRole; text: string }>;
}

export interface AudioTtsResponse {
  audioBase64: string;
  mimeType: string;
  model: string;
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Fall back to status text
  }
  return `Request failed (${response.status} ${response.statusText || 'Error'}).`;
}

export async function convertArticleToScript(params: {
  articleText: string;
  hosts: [HostConfig, HostConfig];
  tone: ScriptTone;
  length: ScriptLength;
  includeCues: boolean;
}): Promise<ConvertScriptResponse> {
  const response = await fetch('/api/script', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      articleText: params.articleText,
      hostAName: params.hosts[0].name,
      hostAStyle: params.hosts[0].stylePrompt,
      hostBName: params.hosts[1].name,
      hostBStyle: params.hosts[1].stylePrompt,
      tone: params.tone,
      length: params.length,
      includeCues: params.includeCues,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

export async function synthesizePodcastAudio(params: {
  turns: DialogueTurn[];
  hosts: [HostConfig, HostConfig];
}): Promise<AudioTtsResponse> {
  const response = await fetch('/api/tts/podcast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      turns: params.turns.map((t) => ({ speaker: t.speaker, text: t.text })),
      hosts: params.hosts.map((h) => ({
        role: h.role,
        name: h.name,
        voice: h.voice,
        stylePrompt: h.stylePrompt,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

export async function synthesizeNarrationAudio(params: {
  text: string;
  voice: GeminiVoice;
  language: string;
  stylePrompt: string;
  engine: NarratorEngine;
}): Promise<AudioTtsResponse> {
  const response = await fetch('/api/tts/narrate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

export interface TranscribeResponse {
  transcript: string;
  model: string;
}

export async function transcribeAudioFile(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<TranscribeResponse> {
  const response = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

export interface ImportUrlResponse {
  title: string;
  text: string;
  sourceUrl: string;
}

<<<<<<< HEAD
export async function importArticleFromUrl(url: string, signal?: AbortSignal): Promise<ImportUrlResponse> {
  const response = await fetch('/api/import/url', {
    signal,
=======
export async function importArticleFromUrl(url: string): Promise<ImportUrlResponse> {
  const response = await fetch('/api/import/url', {
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

