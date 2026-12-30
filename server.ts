import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { formatGeminiErrorResponse, withRetry } from './src/utils/retryUtils.ts';
import { buildRobotsTxt, buildSitemapXml, normalizeBaseUrl } from './src/utils/sitemapUtils.ts';
import {
  MAX_PAUSE_SEGMENTS,
  convertPausesForDialogue,
  splitTextByPauses,
} from './src/utils/pronunciationUtils.ts';
import { spliceWavTimeline } from './src/utils/wavSplice.ts';
import {
  extractArticleFromHtml,
  extractFromMarkdown,
  normalizeImportedText,
  validatePublicImportUrl,
} from './src/utils/importUtils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const ALLOWED_LANGUAGES = new Set([
  'auto',
  'fil',
  'taglish',
  'en-US',
  'en-GB',
  'es-ES',
  'fr-FR',
  'de-DE',
  'ja-JP',
]);

dotenv.config({ path: ['.env.local', '.env'], quiet: true });
const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)?.trim();
if (!apiKey) {
  console.warn('Set GEMINI_API_KEY in .env.local to enable Gemini features.');
}

function createClient(apiVersion?: string) {
  return apiKey
    ? new GoogleGenAI({
        apiKey,
        apiVersion,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;
}

const ai = createClient();
// Audio interactions require the v1beta speech configuration.
const audioAi = createClient('v1beta');

function formatGeminiError(
  err: unknown,
  context: 'script' | 'audio' | 'transcribe' = 'audio',
): { status: number; message: string } {
  return formatGeminiErrorResponse(err, Boolean(apiKey), context);
}

function getToneDirective(tone: string): string {
  switch (tone) {
    case 'analytical':
      return 'Thoughtful, structured deep-dive conversation unpacking trade-offs and real evidence.';
    case 'newsbrief':
      return 'Tight, energetic morning news briefing hitting key takeaways quickly without fluff.';
    case 'debate':
      return 'Respectful counterpoint debate where Host A and Host B challenge each other constructively.';
    default:
      return 'Warm, curious public-radio conversation with vivid examples and easy rhythm.';
  }
}

function getLengthDirective(length: string): string {
  switch (length) {
    case 'short':
      return 'Write 4 to 6 concise speaker turns (roughly 120 to 180 words total).';
    case 'full':
      return 'Write 14 to 16 substantive speaker turns (roughly 480 to 620 words total).';
    default:
      return 'Write 8 to 10 engaging speaker turns (roughly 260 to 360 words total).';
  }
}

async function metered<T>(
  res: express.Response,
  operation: () => Promise<T>,
  options: Parameters<typeof withRetry>[1],
) {
  const totals = (res.locals.meter ??= { attempts: 0, input: 0, output: 0, measured: false });
  return withRetry(async () => {
    if (res.destroyed) throw Error('Cancelled');
    totals.attempts++;
    try {
      const result = await operation();
      const usage = (
        result as {
          usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number };
        }
      ).usage;
      if (usage) {
        const input = usage.total_input_tokens ?? 0;
        totals.input += input;
        totals.output +=
          usage.total_tokens != null
            ? Math.max(0, usage.total_tokens - input)
            : (usage.total_output_tokens ?? 0);
        totals.measured = true;
      }
      return result;
    } finally {
      if (!res.headersSent) res.setHeader('X-Voicepress-Usage', JSON.stringify(totals));
    }
  }, options);
}

function createApi() {
  const app = express();
  app.use(express.json({ limit: '22mb' }));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  const resolvePublicOrigin = (req: express.Request): string => {
    if (process.env.APP_URL && process.env.APP_URL.trim()) {
      return normalizeBaseUrl(process.env.APP_URL);
    }
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '')
      .split(',')[0]
      .trim();
    const proto =
      forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
    const forwardedHost = String(req.headers['x-forwarded-host'] ?? '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || req.get('host') || 'localhost:3000';
    return normalizeBaseUrl(`${proto}://${host}`);
  };

  app.get('/sitemap.xml', (req, res) => {
    const xml = buildSitemapXml(resolvePublicOrigin(req));
    res
      .status(200)
      .set('Content-Type', 'application/xml; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(xml);
  });

  app.get('/robots.txt', (req, res) => {
    const robots = buildRobotsTxt(resolvePublicOrigin(req));
    res
      .status(200)
      .set('Content-Type', 'text/plain; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(robots);
  });

  app.post('/api/write', async (req, res) => {
    const { action, text, language, style, format, cast } = req.body ?? {};
    if (!ai) {
      res.status(503).json({ error: 'A Gemini key is required for AI writing.' });
      return;
    }
    if (
      ![
        'Generate from topic',
        'Correct grammar and spelling',
        'Rewrite',
        'Summarize',
        'Translate',
        'Suggest emotion and pauses',
      ].includes(action) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 20000
    ) {
      res.status(400).json({ error: 'Choose a writing tool and enter up to 20,000 characters.' });
      return;
    }
    try {
      const response = await metered(
        res,
        () =>
          ai.interactions.create({
            model: 'gemini-helium',
            store: false,
            system_instruction:
              'Edit spoken scripts. Follow the requested action. Preserve facts and speaker labels. For dialogue return one line per turn starting with the exact speaker label and colon. For suggestions insert sparse [pause 1s] markers and suggest a narrator emotion. Otherwise omit emotion. Return only the requested script in text.',
            input: JSON.stringify({
              action,
              text,
              language: String(language).slice(0, 60),
              style: String(style).slice(0, 500),
              format: String(format).slice(0, 60),
              cast: Array.isArray(cast) ? cast.slice(0, 12).map((h) => String(h).slice(0, 32)) : [],
            }),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                  emotion: {
                    type: 'string',
                    enum: [
                      'Neutral',
                      'Happy',
                      'Sad',
                      'Angry',
                      'Excited',
                      'Serious',
                      'Whisper',
                      'Dramatic',
                      'Storytelling',
                    ],
                  },
                },
                required: ['text'],
              },
            },
          }),
        { maxRetries: 1 },
      );
      const data = JSON.parse(response.output_text || '{}');
      if (typeof data.text !== 'string' || !data.text.trim()) throw Error('Empty suggestion');
      res.json({ text: data.text, emotion: data.emotion });
    } catch (err) {
      const formatted = formatGeminiError(err, 'script');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/script', async (req, res) => {
    if (!ai) {
      const { status, message } = formatGeminiError('Missing API key');
      res.status(status).json({ error: message });
      return;
    }
    try {
      const body = req.body ?? {};
      const articleText = typeof body.articleText === 'string' ? body.articleText.trim() : '';
      if (!articleText) {
        res
          .status(400)
          .json({ error: 'Paste an article or source notes before converting to a script.' });
        return;
      }
      if (articleText.length > 20000) {
        res
          .status(400)
          .json({ error: 'Source text is too long. Please keep it under 20,000 characters.' });
        return;
      }

      const hostAName =
        typeof body.hostAName === 'string' && body.hostAName.trim()
          ? body.hostAName.trim().slice(0, 32)
          : 'Maya';
      const hostBName =
        typeof body.hostBName === 'string' && body.hostBName.trim()
          ? body.hostBName.trim().slice(0, 32)
          : 'Devon';
      const hostAStyle =
        typeof body.hostAStyle === 'string'
          ? body.hostAStyle.trim().slice(0, 200)
          : 'Warm, articulate lead host';
      const hostBStyle =
        typeof body.hostBStyle === 'string' ? body.hostBStyle.trim().slice(0, 200) : 'Curious co-host';
      const tone = typeof body.tone === 'string' ? body.tone : 'conversational';
      const length = typeof body.length === 'string' ? body.length : 'medium';
      const includeCues = Boolean(body.includeCues);

      const cast = Array.isArray(body.cast)
        ? body.cast
            .slice(0, 12)
            .map((h: { role: string; name: string; style: string }) => ({
              role: String(h?.role),
              name: String(h?.name).slice(0, 32),
              style: String(h?.style).slice(0, 260),
            }))
            .filter((h: { role: string }) => /^[A-L]$/.test(h.role))
        : [];
      const roles: string[] = cast.length >= 2 ? cast.map((h: { role: string }) => h.role) : ['A', 'B'];
      const cueInstruction = includeCues
        ? 'Sparingly weave natural Gemini TTS vocal cues directly into dialogue when fitting: <breath>, <laugh>, <gasp>, and subtle backchannel tokens like |yeah| or |mhm| (at most 1 cue every couple of turns so it sounds human, never theatrical).'
        : 'Do not include any bracketed tags or pipe backchannel tokens; write clean spoken prose only.';

      const interaction = await metered(
        res,
        () =>
          ai.interactions.create({
            model: 'gemini-helium',
            store: false,
            system_instruction:
              'You are an experienced public-radio script producer. Adapt pasted source articles into natural, spoken dialogue scripts without inventing false statistics or adding stage directions outside allowed cues.',
            input: [
              `Host A: ${hostAName} (style: ${hostAStyle})`,
              `Host B: ${hostBName} (style: ${hostBStyle})`,
              `Tone: ${getToneDirective(tone)}`,
              `Length: ${getLengthDirective(length)}`,
              cueInstruction,
              'Return an episode title and turns using all listed speakers. Do not prefix text with speaker names. Cast: ' +
                JSON.stringify(cast),
              '',
              'SOURCE ARTICLE:',
              articleText,
            ].join('\n'),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string', description: 'Short engaging episode title (4-8 words).' },
                  turns: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        speaker: { type: 'string', enum: roles },
                        text: {
                          type: 'string',
                          description: 'Spoken dialogue line without speaker label prefix.',
                        },
                      },
                      required: ['speaker', 'text'],
                    },
                  },
                },
                required: ['title', 'turns'],
              },
            },
          }),
        { maxRetries: 2, baseDelayMs: 650 },
      );

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        turns?: Array<{ speaker?: string; text?: string }>;
      };

      const turns = Array.isArray(parsed.turns)
        ? parsed.turns
            .filter((t) => typeof t?.text === 'string' && t.text.trim().length > 0)
            .map((t) => ({
              speaker: t.speaker && roles.includes(t.speaker) ? t.speaker : 'A',
              text: String(t.text).trim(),
            }))
        : [];

      if (turns.length === 0) {
        res
          .status(502)
          .json({ error: 'The script model returned an empty dialogue. Please try again.' });
        return;
      }

      res.json({
        title:
          typeof parsed.title === 'string' && parsed.title.trim()
            ? parsed.title.trim()
            : 'Untitled Episode',
        turns,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'script');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts/podcast', async (req, res) => {
    if (!audioAi) {
      const { status, message } = formatGeminiError('Missing API key');
      res.status(status).json({ error: message });
      return;
    }
    try {
      const body = req.body ?? {};
      const rawTurns = Array.isArray(body.turns) ? body.turns : [];
      const rawHosts = Array.isArray(body.hosts) ? body.hosts : [];

      if (rawTurns.length === 0) {
        res.status(400).json({ error: 'Add at least one dialogue turn before generating audio.' });
        return;
      }
      if (rawTurns.length > 40) {
        res
          .status(400)
          .json({ error: 'Please keep scripts to 40 dialogue turns or fewer per audio render.' });
        return;
      }

      const hostAInput = rawHosts.find((h: { role?: string }) => h?.role === 'A') ?? rawHosts[0] ?? {};
      const hostBInput = rawHosts.find((h: { role?: string }) => h?.role === 'B') ?? rawHosts[1] ?? {};

      const hostAName =
        typeof hostAInput.name === 'string' && hostAInput.name.trim()
          ? hostAInput.name.trim().slice(0, 32)
          : 'Maya';
      let hostBName =
        typeof hostBInput.name === 'string' && hostBInput.name.trim()
          ? hostBInput.name.trim().slice(0, 32)
          : 'Devon';

      // Distinct speaker keys required by Gemini multi-speaker speech_config
      if (hostAName.toLowerCase() === hostBName.toLowerCase()) {
        hostBName = `${hostBName} 2`;
      }

      const hostAVoice = ALLOWED_VOICES.has(hostAInput.voice) ? hostAInput.voice : 'Kore';
      const hostBVoice = ALLOWED_VOICES.has(hostBInput.voice) ? hostBInput.voice : 'Puck';
      const hostAStyle =
        typeof hostAInput.stylePrompt === 'string' && hostAInput.stylePrompt.trim()
          ? hostAInput.stylePrompt.trim().slice(0, 260)
          : 'Warm, articulate lead host';
      const hostBStyle =
        typeof hostBInput.stylePrompt === 'string' && hostBInput.stylePrompt.trim()
          ? hostBInput.stylePrompt.trim().slice(0, 260)
          : 'Curious, natural co-host';

      const validTurns = rawTurns
        .map((t: { speaker?: string; text?: string }) => ({
          speaker: t?.speaker === 'B' ? ('B' as const) : ('A' as const),
          text: typeof t?.text === 'string' ? t.text.trim() : '',
        }))
        .filter((t: { text: string }) => t.text.length > 0);

      if (validTurns.length === 0) {
        res
          .status(400)
          .json({ error: 'All dialogue turns are empty. Add spoken text to generate audio.' });
        return;
      }

      const totalChars = validTurns.reduce((sum: number, t: { text: string }) => sum + t.text.length, 0);
      if (totalChars > 12000) {
        res
          .status(400)
          .json({ error: 'Dialogue script exceeds 12,000 characters. Trim a few turns and try again.' });
        return;
      }

      let dialoguePauseTotal = 0;
      const preparedTurns = validTurns
        .map((turn: { speaker: 'A' | 'B'; text: string }) => {
          const converted = convertPausesForDialogue(turn.text);
          dialoguePauseTotal += converted.totalPauseSeconds;
          return {
            speaker: turn.speaker,
            text: converted.text,
          };
        })
        .filter((t: { text: string }) => t.text.length > 0);

      if (preparedTurns.length === 0) {
        res
          .status(400)
          .json({ error: 'All dialogue turns contain only pauses. Add spoken text to generate audio.' });
        return;
      }

      const pauseStyleHint =
        dialoguePauseTotal > 0 ? ' Honor ellipses as deliberate spoken pauses.' : '';

      const interaction = await metered(
        res,
        () =>
          audioAi.interactions.create({
            model: 'gemini-3.8-flash-tts',
            input: [{ type: 'user_input', content: preparedTurns.map((turn: { speaker: 'A' | 'B'; text: string }) => {
              const speakerName = turn.speaker === 'A' ? hostAName : hostBName;
              const style = `${turn.speaker === 'A' ? hostAStyle : hostBStyle}${pauseStyleHint}`.trim();
              return {
                type: 'text',
                text: turn.text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    speaker: speakerName,
                    style,
                  },
                ],
              };
            }) }],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: {
                speakers: [
                  { speaker: hostAName, voice: hostAVoice },
                  { speaker: hostBName, voice: hostBVoice },
                ],
              },
            },
            store: false,
          }),
        { maxRetries: 1, baseDelayMs: 650 },
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Gemini TTS did not return audio data. Please try again.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: 'gemini-3.8-flash-tts',
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'audio');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts/narrate', async (req, res) => {
    if (!audioAi) {
      const { status, message } = formatGeminiError('Missing API key');
      res.status(status).json({ error: message });
      return;
    }
    try {
      const body = req.body ?? {};
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) {
        res.status(400).json({ error: 'Paste article text before generating narration.' });
        return;
      }
      if (text.length > 12000) {
        res
          .status(400)
          .json({ error: 'Article text exceeds 12,000 characters. Shorten the excerpt and try again.' });
        return;
      }

      const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : 'Kore';
      const language = ALLOWED_LANGUAGES.has(body.language) ? body.language : 'en-US';
      const stylePrompt =
        typeof body.stylePrompt === 'string' ? body.stylePrompt.trim().slice(0, 260) : '';
      const model = body.engine === 'expressive' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

      const segments = splitTextByPauses(text);
      const textSegments = segments.filter((s) => s.type === 'text');
      const hasPauses = segments.some((s) => s.type === 'pause');

      if (textSegments.length === 0) {
        res
          .status(400)
          .json({ error: 'Add spoken text alongside your pause markers before generating speech.' });
        return;
      }

      if (textSegments.length > MAX_PAUSE_SEGMENTS) {
        res.status(400).json({
          error: `Please keep scripts to ${MAX_PAUSE_SEGMENTS} spoken segments (${MAX_PAUSE_SEGMENTS - 1} pause breaks) per render.`,
        });
        return;
      }

      const synthesizeSegment = async (segmentText: string) =>
        metered(
          res,
          () =>
            audioAi.interactions.create({
              model,
              input: [{ type: 'user_input', content: [
                {
                  type: 'text',
                  text: segmentText,
                  ...(stylePrompt
                    ? {
                        annotations: [
                          {
                            type: 'speech_metadata',
                            style: stylePrompt,
                          },
                        ],
                      }
                    : {}),
                },
              ] }],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    ...(['auto', 'fil', 'taglish'].includes(language) ? {} : { language }),
                    voice,
                  },
                ],
              },
              store: false,
            }),
          { maxRetries: 1, baseDelayMs: 650 },
        );

      // Fast single-pass path when no custom pauses exist
      if (!hasPauses && textSegments.length === 1) {
        const interaction = await synthesizeSegment(textSegments[0].text);
        const audio = interaction.output_audio;
        if (!audio?.data) {
          res.status(502).json({ error: 'Gemini TTS did not return audio data. Please try again.' });
          return;
        }
        res.json({
          audioBase64: audio.data,
          mimeType: audio.mime_type || 'audio/wav',
          model,
        });
        return;
      }

      // Multi-segment path: synthesize each spoken span and splice exact PCM silence
      const timeline: Array<{ type: 'wav'; bytes: Uint8Array } | { type: 'silence'; seconds: number }> =
        [];

      for (const seg of segments) {
        if (seg.type === 'pause') {
          timeline.push({ type: 'silence', seconds: seg.seconds });
        } else {
          const interaction = await synthesizeSegment(seg.text);
          const audio = interaction.output_audio;
          if (!audio?.data) {
            res
              .status(502)
              .json({ error: 'Gemini TTS did not return audio data for a segment. Please try again.' });
            return;
          }

          const rawBuf = Buffer.from(audio.data, 'base64');
          timeline.push({
            type: 'wav',
            bytes: new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength),
          });
        }
      }

      const spliced = spliceWavTimeline(timeline);
      if (spliced) {
        res.json({
          audioBase64: Buffer.from(spliced).toString('base64'),
          mimeType: 'audio/wav',
          model,
        });
        return;
      }

      // Graceful fallback if returned audio is non-PCM: synthesize single-pass with ellipses
      const fallback = convertPausesForDialogue(text);
      const fallbackInteraction = await synthesizeSegment(fallback.text || text);
      const fallbackAudio = fallbackInteraction.output_audio;
      if (!fallbackAudio?.data) {
        res.status(502).json({ error: 'Incomplete recording. Retry the failed render.' });
        return;
      }
      res.json({
        audioBase64: fallbackAudio.data,
        mimeType: fallbackAudio.mime_type || 'audio/wav',
        model,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'audio');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const AUDIO_MIME_MAP: Record<string, string> = {
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/wav': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/webm': 'audio/webm',
    'audio/ogg': 'audio/ogg',
    'audio/mp4': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-m4a': 'audio/mp4',
    'audio/flac': 'audio/flac',
    'audio/aac': 'audio/aac',
  };

  app.post('/api/transcribe', async (req, res) => {
    if (!audioAi) {
      const { status, message } = formatGeminiError('Missing API key');
      res.status(status).json({ error: message });
      return;
    }
    try {
      const body = req.body ?? {};
      const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime =
        typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : '';

      if (!rawBase64) {
        res.status(400).json({ error: 'Upload or record an audio clip before transcribing.' });
        return;
      }

      const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
      const estimatedBytes = Math.floor((cleanedBase64.length * 3) / 4);
      if (estimatedBytes > 15 * 1024 * 1024) {
        res.status(400).json({ error: 'Audio file is larger than 15 MB. Upload a shorter recording.' });
        return;
      }

      const mimeType = AUDIO_MIME_MAP[rawMime];
      if (!mimeType) {
        res.status(400).json({
          error: 'Unsupported audio format. Please use MP3, WAV, M4A, OGG, WebM, AAC, or FLAC.',
        });
        return;
      }

      const interaction = await metered(
        res,
        () =>
          audioAi.interactions.create({
            model: 'gemini-3.5-transcribe',
            input: [
              {
                type: 'audio',
                data: cleanedBase64,
                mime_type: mimeType,
              },
              {
                type: 'text',
                text: 'Transcribe this audio accurately with natural punctuation and clean paragraph breaks. Return only the spoken transcript.',
              },
            ],
            store: false,
          }),
        { maxRetries: 1, baseDelayMs: 650 },
      );

      const transcript = (interaction.output_text ?? '').trim();
      if (!transcript) {
        res.status(502).json({ error: 'No speech was detected in this audio clip.' });
        return;
      }

      res.json({
        transcript,
        model: 'gemini-3.5-transcribe',
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'transcribe');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/import/url', async (req, res) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawUrl) {
        res.status(400).json({ error: 'Paste a web article URL to import.' });
        return;
      }

      let currentUrl = validatePublicImportUrl(rawUrl);
      let response: Response | null = null;

      for (let hop = 0; hop < 4; hop += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const nextRes = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent': 'VoicepressBot/1.0 (+article-reader)',
              Accept: 'text/html,text/plain,text/markdown;q=0.9,*/*;q=0.1',
            },
          });
          clearTimeout(timer);

          if (nextRes.status >= 300 && nextRes.status < 400) {
            const loc = nextRes.headers.get('location');
            if (!loc) {
              res.status(502).json({ error: 'The URL redirected without a destination.' });
              return;
            }
            currentUrl = validatePublicImportUrl(new URL(loc, currentUrl).toString());
            continue;
          }
          response = nextRes;
          break;
        } catch (fetchErr) {
          clearTimeout(timer);
          throw fetchErr;
        }
      }

      if (!response) {
        res.status(502).json({ error: 'Too many redirects while loading that URL.' });
        return;
      }
      if (!response.ok) {
        res.status(400).json({ error: `Could not fetch that page (HTTP ${response.status}).` });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType && !contentType.includes('text/') && !contentType.includes('application/xhtml')) {
        res.status(400).json({ error: 'Only web pages and plain text URLs can be imported.' });
        return;
      }

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > 1_500_000) {
        res.status(400).json({ error: 'That page is too large to import (limit 1.5 MB).' });
        return;
      }

      const rawText = new TextDecoder('utf-8').decode(arrayBuf);
      const fallbackTitle = currentUrl.hostname.replace(/^www\./, '');
      const extracted =
        contentType.includes('text/markdown') || currentUrl.pathname.endsWith('.md')
          ? extractFromMarkdown(rawText, fallbackTitle)
          : contentType.includes('text/plain')
            ? { title: fallbackTitle, text: normalizeImportedText(rawText) }
            : extractArticleFromHtml(rawText, fallbackTitle);

      if (!extracted.text || extracted.text.length < 10) {
        res.status(422).json({
          error:
            'Could not extract readable text from that page. Try pasting or uploading the file directly.',
        });
        return;
      }

      res.json({
        title: extracted.title || fallbackTitle,
        text: extracted.text,
        sourceUrl: currentUrl.toString(),
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Timed out while loading that URL. Please try again.'
          : err instanceof Error
            ? err.message
            : 'Could not import that URL.';
      res.status(400).json({ error: msg });
    }
  });

  return app;
}

const app = createApi();
export default app;

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8.3 still injects /@vite/client and unconditionally opens a WebSocket
    // on port 24678 even with hmr: false and ws: false, which throws
    // "WebSocket closed without opened." in proxied HTTPS previews and locally.
    // Replace the HMR transport with a no-op so CSS helpers (updateStyle,
    // removeStyle, createHotContext) and import.meta.hot.send() calls (such as
    // vite-plugin-pwa's dev hook) all succeed without opening a WebSocket or
    // throwing SendBeforeConnectError.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = { async connect() {}, async disconnect() {}, async send() {} };',
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, process.env.VOICEPRESS_HOST || '0.0.0.0', () => {
    console.log(`Voicepress server listening on http://localhost:${port}`);
  });
}

// Vercel imports the app and manages its own HTTP listener.
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
