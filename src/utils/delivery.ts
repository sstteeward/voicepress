import type { Delivery, HostConfig } from '../types/studio';
import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';

export const emotions = [
  'Neutral',
  'Happy',
  'Sad',
  'Angry',
  'Excited',
  'Serious',
  'Whisper',
  'Dramatic',
  'Storytelling',
];
export function direction(d: Delivery & { language?: string; stylePrompt: string }) {
  const language =
    d.language === 'taglish'
      ? 'Natural Filipino-English code switching, preserve both languages.'
      : d.language === 'fil'
        ? 'Natural Filipino (Tagalog) delivery.'
        : '';
  return [language, d.emotion && d.emotion !== 'Neutral' ? d.emotion + ' delivery.' : '', d.stylePrompt]
    .filter(Boolean)
    .join(' ')
    .slice(0, 260);
}
export function needsClips(hosts: HostConfig[]) {
  return (
    hosts.length > 2 ||
    hosts.some((h) => (h.speed && h.speed !== 1) || h.pitch || (h.language && h.language !== 'auto'))
  );
}
export function decode64(text: string) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
export function encode64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
export function wav(samples: Float32Array, rate: number) {
  const data = new Int16Array(samples.length);
  for (let i = 0; i < data.length; i++)
    data[i] = Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767);
  return buildPcmWavWithSilences(
    { sampleRate: rate, numChannels: 1, bitsPerSample: 16, byteRate: rate * 2, blockAlign: 2 },
    [{ type: 'pcm', data: new Uint8Array(data.buffer) }],
  );
}
// Resample within each grain for pitch. Align overlapping grains by waveform
// similarity, advancing the source clock independently for tempo.
export function stretch(input: Float32Array, rate: number, speed = 1, pitch = 0) {
  if (
    !Number.isFinite(speed) ||
    speed < 0.5 ||
    speed > 2 ||
    !Number.isFinite(pitch) ||
    Math.abs(pitch) > 6
  )
    throw Error('Invalid delivery settings');
  const ratio = 2 ** (pitch / 12),
    hop = Math.round(rate * 0.024),
    out = new Float32Array(Math.round(input.length / speed));
  const at = (i: number) => {
    const j = Math.floor(i);
    return (input[j] || 0) * (1 - i + j) + (input[j + 1] || 0) * (i - j);
  };
  for (let offset = 0; offset < out.length; offset += hop) {
    let start = offset * speed;
    if (offset) {
      let best = Infinity;
      for (let delta = -Math.floor(hop * 0.4); delta < hop * 0.4; delta += 2) {
        const pos = offset * speed + delta;
        if (pos < 0) continue;
        let error = 0;
        for (let k = 0; k < hop && offset + k < out.length; k += 8)
          error += (out[offset + k] - at(pos + k * ratio)) ** 2;
        if (error < best) {
          best = error;
          start = pos;
        }
      }
    }
    for (let k = 0; k < 2 * hop && offset + k < out.length; k++) {
      const mix = offset && k < hop ? 0.5 - 0.5 * Math.cos((Math.PI * k) / hop) : 1;
      out[offset + k] = out[offset + k] * (1 - mix) + mix * at(start + k * ratio);
    }
  }
  return out;
}
export function processDelivery(audio: string, d: Delivery) {
  if ((d.speed ?? 1) === 1 && !d.pitch) return audio;
  const parsed = parsePcmWav(decode64(audio));
  if (!parsed || parsed.bitsPerSample !== 16 || parsed.numChannels !== 1)
    throw Error('Delivery processing requires mono PCM16 WAV.');
  const data = new Int16Array(parsed.pcmData.slice().buffer);
  return encode64(
    wav(
      stretch(
        Float32Array.from(data, (x) => x / 32768),
        parsed.sampleRate,
        d.speed,
        d.pitch,
      ),
      parsed.sampleRate,
    ),
  );
}
