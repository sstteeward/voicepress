import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { formatGeminiErrorResponse, withRetry } from './src/utils/retryUtils.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  normalizeBaseUrl,
} from './src/utils/sitemapUtils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const ALLOWED_LANGUAGES = new Set(['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP']);

// Shared client for text/script generation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client required for Gemini 3.8 TTS models and speech_metadata/speech_config
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function formatGeminiError(
  err: unknown,
  context: 'script' | 'audio' | 'transcribe' = 'audio'
): { status: number; message: string } {
  return formatGeminiErrorResponse(err, Boolean(process.env.GEMINI_API_KEY), context);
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '22mb' }));

  const resolvePublicOrigin = (req: express.Request): string => {
    if (process.env.APP_URL && process.env.APP_URL.trim()) {
      return normalizeBaseUrl(process.env.APP_URL);
    }
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
    const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
    const forwardedHost = String(req.headers['x-forwarded-host'] ?? '').split(',')[0].trim();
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

  app.post('/api/script', async (req, res) => {
    try {
      const body = req.body ?? {};
      const articleText = typeof body.articleText === 'string' ? body.articleText.trim() : '';
      if (!articleText) {
        res.status(400).json({ error: 'Paste an article or source notes before converting to a script.' });
        return;
      }
      if (articleText.length > 20000) {
        res.status(400).json({ error: 'Source text is too long. Please keep it under 20,000 characters.' });
        return;
      }

      const hostAName = typeof body.hostAName === 'string' && body.hostAName.trim() ? body.hostAName.trim().slice(0, 32) : 'Maya';
      const hostBName = typeof body.hostBName === 'string' && body.hostBName.trim() ? body.hostBName.trim().slice(0, 32) : 'Devon';
      const hostAStyle = typeof body.hostAStyle === 'string' ? body.hostAStyle.trim().slice(0, 200) : 'Warm, articulate lead host';
      const hostBStyle = typeof body.hostBStyle === 'string' ? body.hostBStyle.trim().slice(0, 200) : 'Curious co-host';
      const tone = typeof body.tone === 'string' ? body.tone : 'conversational';
      const length = typeof body.length === 'string' ? body.length : 'medium';
      const includeCues = Boolean(body.includeCues);

      const cueInstruction = includeCues
        ? 'Sparingly weave natural Gemini TTS vocal cues directly into dialogue when fitting: <breath>, <laugh>, <gasp>, and subtle backchannel tokens like |yeah| or |mhm| (at most 1 cue every couple of turns so it sounds human, never theatrical).'
        : 'Do not include any bracketed tags or pipe backchannel tokens; write clean spoken prose only.';

      const interaction = await withRetry(
        () =>
          ai.interactions.create({
            model: 'gemini-helium',
            store: false,
            system_instruction:
              'You are an experienced public-radio script producer. Adapt pasted source articles into natural, spoken two-host dialogue scripts without inventing false statistics or adding stage directions outside allowed cues.',
            input: [
              `Host A: ${hostAName} (style: ${hostAStyle})`,
              `Host B: ${hostBName} (style: ${hostBStyle})`,
              `Tone: ${getToneDirective(tone)}`,
              `Length: ${getLengthDirective(length)}`,
              cueInstruction,
              'Return a crisp episode title and an ordered array of turns alternating naturally between speaker "A" and speaker "B". Do not prefix turn text with speaker names.',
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
                        speaker: { type: 'string', enum: ['A', 'B'] },
                        text: { type: 'string', description: 'Spoken dialogue line without speaker label prefix.' },
                      },
                      required: ['speaker', 'text'],
                    },
                  },
                },
                required: ['title', 'turns'],
              },
            },
          }),
        { maxRetries: 2, baseDelayMs: 650 }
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
              speaker: t.speaker === 'B' ? ('B' as const) : ('A' as const),
              text: String(t.text).trim(),
            }))
        : [];

      if (turns.length === 0) {
        res.status(502).json({ error: 'The script model returned an empty dialogue. Please try again.' });
        return;
      }

      res.json({
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : 'Untitled Episode',
        turns,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'script');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts/podcast', async (req, res) => {
    try {
      const body = req.body ?? {};
      const rawTurns = Array.isArray(body.turns) ? body.turns : [];
      const rawHosts = Array.isArray(body.hosts) ? body.hosts : [];

      if (rawTurns.length === 0) {
        res.status(400).json({ error: 'Add at least one dialogue turn before generating audio.' });
        return;
      }
      if (rawTurns.length > 40) {
        res.status(400).json({ error: 'Please keep scripts to 40 dialogue turns or fewer per audio render.' });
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
        res.status(400).json({ error: 'All dialogue turns are empty. Add spoken text to generate audio.' });
        return;
      }

      const totalChars = validTurns.reduce((sum: number, t: { text: string }) => sum + t.text.length, 0);
      if (totalChars > 12000) {
        res.status(400).json({ error: 'Dialogue script exceeds 12,000 characters. Trim a few turns and try again.' });
        return;
      }

      const interaction = await withRetry(
        () =>
          audioAi.interactions.create({
            model: 'gemini-3.8-flash-tts',
            input: validTurns.map((turn: { speaker: 'A' | 'B'; text: string }) => {
              const speakerName = turn.speaker === 'A' ? hostAName : hostBName;
              const style = turn.speaker === 'A' ? hostAStyle : hostBStyle;
              return {
                type: 'text',
                text: `${speakerName}: ${turn.text}`,
                annotations: [
                  {
                    type: 'speech_metadata',
                    speaker: speakerName,
                    style,
                  },
                ],
              };
            }),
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
        { maxRetries: 1, baseDelayMs: 650 }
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
    try {
      const body = req.body ?? {};
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) {
        res.status(400).json({ error: 'Paste article text before generating narration.' });
        return;
      }
      if (text.length > 12000) {
        res.status(400).json({ error: 'Article text exceeds 12,000 characters. Shorten the excerpt and try again.' });
        return;
      }

      const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : 'Kore';
      const language = ALLOWED_LANGUAGES.has(body.language) ? body.language : 'en-US';
      const stylePrompt =
        typeof body.stylePrompt === 'string' ? body.stylePrompt.trim().slice(0, 260) : '';
      const model =
        body.engine === 'expressive'
          ? 'gemini-3.8-flash-tts'
          : 'gemini-3.8-flash-lite-tts';

      const interaction = await withRetry(
        () =>
          audioAi.interactions.create({
            model,
            input: [
              {
                type: 'text',
                text,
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
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language,
                  voice,
                },
              ],
            },
            store: false,
          }),
        { maxRetries: 1, baseDelayMs: 650 }
      );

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
    try {
      const body = req.body ?? {};
      const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : '';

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

      const interaction = await withRetry(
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
        { maxRetries: 1, baseDelayMs: 650 }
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

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Voicepress server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
