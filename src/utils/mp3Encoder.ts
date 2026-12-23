import { Mp3Encoder } from '@breezystack/lamejs';
import { parsePcmWav } from './wavSplice';

const CHUNK_SIZE = 1152 * 16;

function float32ToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, input[i]));
    out[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return out;
}

function extractPcmChannelsFromWavBytes(
  wavBytes: Uint8Array
): { sampleRate: number; channels: Int16Array[] } | null {
  const parsed = parsePcmWav(wavBytes);
  if (!parsed) return null;

  const numChannels = Math.min(2, parsed.numChannels);
  const frameCount = Math.floor(parsed.pcmData.byteLength / parsed.blockAlign);
  if (frameCount <= 0) return null;

  const view = new DataView(
    parsed.pcmData.buffer,
    parsed.pcmData.byteOffset,
    parsed.pcmData.byteLength
  );
  const bytesPerSample = parsed.bitsPerSample / 8;

  const channels: Int16Array[] = Array.from(
    { length: numChannels },
    () => new Int16Array(frameCount)
  );

  for (let frame = 0; frame < frameCount; frame += 1) {
    const frameOffset = frame * parsed.blockAlign;
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sampleOffset = frameOffset + ch * bytesPerSample;
      if (parsed.bitsPerSample === 16) {
        channels[ch][frame] = view.getInt16(sampleOffset, true);
      } else if (parsed.bitsPerSample === 8) {
        channels[ch][frame] = (view.getUint8(sampleOffset) - 128) << 8;
      } else if (parsed.bitsPerSample === 24) {
        const b0 = view.getUint8(sampleOffset);
        const b1 = view.getUint8(sampleOffset + 1);
        const b2 = view.getUint8(sampleOffset + 2);
        const val = (b2 << 24) | (b1 << 16) | (b0 << 8);
        channels[ch][frame] = val >> 16;
      } else if (parsed.bitsPerSample === 32) {
        channels[ch][frame] = view.getInt32(sampleOffset, true) >> 16;
      } else {
        return null;
      }
    }
  }

  return { sampleRate: parsed.sampleRate, channels };
}

/**
 * Pure PCM-to-MP3 encoder (works identically in browser and Node tests).
 */
export function encodePcmToMp3Bytes(
  channels: Int16Array[],
  sampleRate: number,
  kbps = 128
): Uint8Array {
  if (channels.length === 0 || channels[0].length === 0) {
    throw new Error('No audio samples available to encode.');
  }

  const channelCount = channels.length >= 2 ? 2 : 1;
  const encoder = new Mp3Encoder(channelCount, sampleRate, kbps);
  const left = channels[0];
  const right = channelCount === 2 ? channels[1] : undefined;

  const mp3Parts: Uint8Array[] = [];
  let totalBytes = 0;

  for (let offset = 0; offset < left.length; offset += CHUNK_SIZE) {
    const end = Math.min(left.length, offset + CHUNK_SIZE);
    const leftChunk = left.subarray(offset, end);
    const encoded = right
      ? encoder.encodeBuffer(leftChunk, right.subarray(offset, end))
      : encoder.encodeBuffer(leftChunk);
    if (encoded.byteLength > 0) {
      mp3Parts.push(encoded);
      totalBytes += encoded.byteLength;
    }
  }

  const flushed = encoder.flush();
  if (flushed.byteLength > 0) {
    mp3Parts.push(flushed);
    totalBytes += flushed.byteLength;
  }

  const output = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of mp3Parts) {
    output.set(part, cursor);
    cursor += part.byteLength;
  }
  return output;
}

/**
 * Encodes a WAV Blob into a compact MP3 Blob entirely in the browser.
 * Uses a fast zero-AudioContext PCM parser path with Web Audio API fallback.
 */
export async function encodeWavBlobToMp3(
  wavBlob: Blob,
  kbps = 128
): Promise<Blob> {
  const arrayBuffer = await wavBlob.arrayBuffer();
  const wavBytes = new Uint8Array(arrayBuffer);

  const directPcm = extractPcmChannelsFromWavBytes(wavBytes);
  if (directPcm) {
    const mp3Bytes = encodePcmToMp3Bytes(
      directPcm.channels,
      directPcm.sampleRate,
      kbps
    );
    return new Blob([mp3Bytes as BlobPart], { type: 'audio/mpeg' });
  }

  // Fallback for non-PCM / compressed WAV containers
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('This browser cannot convert this audio format to MP3.');
  }

  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const channelCount = Math.min(2, decoded.numberOfChannels);
    const channels: Int16Array[] = [];
    for (let ch = 0; ch < channelCount; ch += 1) {
      channels.push(float32ToInt16(decoded.getChannelData(ch)));
    }
    const mp3Bytes = encodePcmToMp3Bytes(channels, decoded.sampleRate, kbps);
    return new Blob([mp3Bytes as BlobPart], { type: 'audio/mpeg' });
  } finally {
    await audioCtx.close().catch(() => {});
  }
}
