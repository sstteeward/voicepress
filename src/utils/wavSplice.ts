export interface ParsedPcmWav {
  audioFormat: number;
  numChannels: number;
  sampleRate: number;
  bitsPerSample: number;
  blockAlign: number;
  byteRate: number;
  pcmData: Uint8Array;
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

/**
 * Parses an uncompressed PCM RIFF/WAV buffer into format metadata and raw PCM samples.
 * Returns null if the buffer is malformed or uses a compressed format.
 */
export function parsePcmWav(input: Uint8Array): ParsedPcmWav | null {
  if (input.byteLength < 44) return null;
  if (readAscii(input, 0, 4) !== 'RIFF' || readAscii(input, 8, 4) !== 'WAVE') {
    return null;
  }

  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let byteRate = 0;
  let blockAlign = 0;
  let pcmData: Uint8Array | null = null;

  while (offset + 8 <= input.byteLength) {
    const chunkId = readAscii(input, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    const dataEnd = Math.min(input.byteLength, dataStart + chunkSize);

    if (chunkId === 'fmt ' && dataEnd - dataStart >= 16) {
      audioFormat = view.getUint16(dataStart, true);
      numChannels = view.getUint16(dataStart + 2, true);
      sampleRate = view.getUint32(dataStart + 4, true);
      byteRate = view.getUint32(dataStart + 8, true);
      blockAlign = view.getUint16(dataStart + 12, true);
      bitsPerSample = view.getUint16(dataStart + 14, true);
    } else if (chunkId === 'data') {
      pcmData = input.subarray(dataStart, dataEnd);
    }

    // Chunks are padded to an even byte boundary
    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  if (
    audioFormat !== 1 ||
    numChannels <= 0 ||
    sampleRate <= 0 ||
    bitsPerSample <= 0 ||
    !pcmData
  ) {
    return null;
  }

  const resolvedBlockAlign =
    blockAlign > 0 ? blockAlign : (numChannels * bitsPerSample) / 8;
  const resolvedByteRate =
    byteRate > 0 ? byteRate : sampleRate * resolvedBlockAlign;

  return {
    audioFormat,
    numChannels,
    sampleRate,
    bitsPerSample,
    blockAlign: resolvedBlockAlign,
    byteRate: resolvedByteRate,
    pcmData,
  };
}

/**
 * Encodes a sequence of raw PCM audio chunks and silence durations into a single
 * standards-compliant uncompressed RIFF/WAV buffer.
 */
export function buildPcmWavWithSilences(
  format: Pick<
    ParsedPcmWav,
    'numChannels' | 'sampleRate' | 'bitsPerSample' | 'blockAlign' | 'byteRate'
  >,
  items: Array<{ type: 'pcm'; data: Uint8Array } | { type: 'silence'; seconds: number }>
): Uint8Array {
  const byteChunks: Uint8Array[] = [];
  let totalPcmBytes = 0;

  for (const item of items) {
    if (item.type === 'pcm') {
      byteChunks.push(item.data);
      totalPcmBytes += item.data.byteLength;
    } else {
      const frames = Math.max(0, Math.round(item.seconds * format.sampleRate));
      const byteLen = frames * format.blockAlign;
      if (byteLen > 0) {
        const fillValue = format.bitsPerSample === 8 ? 128 : 0;
        const silence = new Uint8Array(byteLen);
        if (fillValue !== 0) silence.fill(fillValue);
        byteChunks.push(silence);
        totalPcmBytes += byteLen;
      }
    }
  }

  const out = new Uint8Array(44 + totalPcmBytes);
  const view = new DataView(out.buffer);

  // RIFF header
  out.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  view.setUint32(4, 36 + totalPcmBytes, true);
  out.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"

  // fmt chunk
  out.set([0x66, 0x6d, 0x74, 0x20], 12); // "fmt "
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, format.numChannels, true);
  view.setUint32(24, format.sampleRate, true);
  view.setUint32(28, format.byteRate, true);
  view.setUint16(32, format.blockAlign, true);
  view.setUint16(34, format.bitsPerSample, true);

  // data chunk
  out.set([0x64, 0x61, 0x74, 0x61], 36); // "data"
  view.setUint32(40, totalPcmBytes, true);

  let cursor = 44;
  for (const chunk of byteChunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }

  return out;
}

/**
 * Splices an ordered timeline of base64 PCM WAV buffers and silence durations
 * into a single WAV buffer. Returns null if any chunk format is unsupported
 * or incompatible.
 */
export function spliceWavTimeline(
  items: Array<
    | { type: 'wav'; bytes: Uint8Array }
    | { type: 'silence'; seconds: number }
  >
): Uint8Array | null {
  let reference: ParsedPcmWav | null = null;
  const resolved: Array<
    { type: 'pcm'; data: Uint8Array } | { type: 'silence'; seconds: number }
  > = [];

  for (const item of items) {
    if (item.type === 'silence') {
      resolved.push({ type: 'silence', seconds: item.seconds });
      continue;
    }
    const parsed = parsePcmWav(item.bytes);
    if (!parsed) return null;
    if (!reference) {
      reference = parsed;
    } else if (
      parsed.sampleRate !== reference.sampleRate ||
      parsed.numChannels !== reference.numChannels ||
      parsed.bitsPerSample !== reference.bitsPerSample
    ) {
      return null;
    }
    resolved.push({ type: 'pcm', data: parsed.pcmData });
  }

  if (!reference) return null;
  return buildPcmWavWithSilences(reference, resolved);
}
