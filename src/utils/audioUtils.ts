import { parsePcmWav } from './wavSplice';

/**
 * Converts a base64-encoded unary WAV payload returned by Gemini TTS
 * directly into a Blob without adding or modifying any WAV header.
 */
export function base64ToWavBlob(base64: string, mimeType = 'audio/wav'): Blob {
  const cleaned = base64.replace(/^data:[^;]+;base64,/, '');
  const binary = window.atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/wav' });
}

/**
 * Decodes normalized amplitude peaks (0..1) from a WAV Blob for waveform display.
 */
export async function extractWaveformPeaks(
  blob: Blob,
  barCount = 96
): Promise<{ peaks: number[]; durationSeconds: number }> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return { peaks: [], durationSeconds: 0 };
  }

  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const channelData = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
    const rawPeaks: number[] = [];

    for (let i = 0; i < barCount; i += 1) {
      const start = i * blockSize;
      const end = Math.min(channelData.length, start + blockSize);
      let sumSquares = 0;
      let count = 0;
      for (let j = start; j < end; j += 1) {
        const v = channelData[j];
        sumSquares += v * v;
        count += 1;
      }
      rawPeaks.push(count > 0 ? Math.sqrt(sumSquares / count) : 0);
    }

    const maxPeak = Math.max(...rawPeaks, 0.001);
    const normalized = rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));

    return { peaks: normalized, durationSeconds: decoded.duration };
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerWavDownload(blob: Blob, filename: string): void {
  triggerFileDownload(blob, filename);
}

/**
 * Computes exact duration in seconds directly from a PCM WAV Blob header
 * without creating an AudioContext. Returns 0 if format is non-PCM.
 */
export async function getWavDurationSeconds(blob: Blob): Promise<number> {
  const buffer = await blob.arrayBuffer();
  const parsed = parsePcmWav(new Uint8Array(buffer));
  if (!parsed || parsed.byteRate <= 0) return 0;
  return parsed.pcmData.byteLength / parsed.byteRate;
}

