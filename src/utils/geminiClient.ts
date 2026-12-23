import { apiRequest } from './usage';
import { parsePcmWav } from './wavSplice';
import { decode64, encode64, needsClips, direction, processDelivery } from './delivery';
import { concatChapterWavs } from './chapterUtils';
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
  cuts?: import('./production').Clip[];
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
  hosts: HostConfig[];
  tone: ScriptTone;
  length: ScriptLength;
  includeCues: boolean;
}): Promise<ConvertScriptResponse> {
  const response = await apiRequest('/api/script', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      articleText: params.articleText,
      cast: params.hosts.map((h) => ({ role: h.role, name: h.name, style: direction(h) })),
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
  segmented?: boolean;
  engine?: NarratorEngine;
  signal?: AbortSignal;
  progress?: (done: number, total: number) => void;
  hosts: HostConfig[];
}): Promise<AudioTtsResponse> {
  if (params.segmented || needsClips(params.hosts)) {
    if (params.turns.length > 40 || params.turns.reduce((n, t) => n + t.text.length, 0) > 12000)
      throw Error('Use at most 40 lines and 12,000 characters.');
    const clips: Uint8Array[] = [];
    const cuts: import('./production').Clip[] = [];
    let start = 0;
    for (const turn of params.turns) {
      const host = params.hosts.find((h) => h.role === turn.speaker);
      if (!host) throw Error('Assign every line to an available speaker.');
      params.progress?.(clips.length, params.turns.length);
      const res = await synthesizeNarrationAudio({
        ...host,
        text: turn.text,
        language: host.language ?? 'auto',
        engine: params.engine ?? 'expressive',
        signal: params.signal,
      });
      const bytes = decode64(res.audioBase64);
      const pcm = parsePcmWav(bytes);
      if (!pcm) throw Error('Invalid segment audio');
      const end = start + pcm.pcmData.length / pcm.byteRate;
      cuts.push({ key: '', start, end, gain: 1, text: turn.text, role: turn.speaker });
      start = end;
      clips.push(bytes);
    }
    const joined = concatChapterWavs(clips, 0);
    if (!joined) throw Error('Unable to combine speaker clips.');
    return {
      cuts,
      model: params.engine === 'lite' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts',
      audioBase64: encode64(joined),
      mimeType: 'audio/wav',
    };
  }
  const response = await apiRequest('/api/tts/podcast', {
    signal: params.signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      turns: params.turns.map((t) => ({ speaker: t.speaker, text: t.text })),
      hosts: params.hosts.map((h) => ({
        role: h.role,
        name: h.name,
        voice: h.voice,
        stylePrompt: direction(h),
      })),
    }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}

export async function synthesizeNarrationAudio(
  params: import('../types/studio').Delivery & {
    signal?: AbortSignal;
    text: string;
    voice: GeminiVoice;
    language: string;
    stylePrompt: string;
    engine: NarratorEngine;
  },
): Promise<AudioTtsResponse> {
  const response = await apiRequest('/api/tts/narrate', {
    signal: params.signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voice: params.voice,
      language: params.language,
      engine: params.engine,
      text: params.text,
      stylePrompt: direction(params),
    }),
  });
  if (!response.ok) throw new Error(await parseApiError(response));
  const result = await response.json();
  return { ...result, audioBase64: processDelivery(result.audioBase64, params) };
}

export interface TranscribeResponse {
  transcript: string;
  model: string;
}

export async function transcribeAudioFile(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<TranscribeResponse> {
  const response = await apiRequest('/api/transcribe', {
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

export async function importArticleFromUrl(
  url: string,
  signal?: AbortSignal,
): Promise<ImportUrlResponse> {
  const response = await fetch('/api/import/url', {
    signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return response.json();
}
