export const DEFAULT_SAMPLE_RATE = 48_000;

export function softLimit(sample: number, ceiling = 0.92): number {
  if (!Number.isFinite(sample)) return 0;
  const scaled = sample / ceiling;
  return Math.tanh(scaled) * ceiling;
}

export function encodeStereoWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate = DEFAULT_SAMPLE_RATE,
): Buffer {
  const frameCount = Math.min(left.length, right.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frameCount * blockAlign;

  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16); // PCM fmt chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < frameCount; i += 1) {
    const l = Math.max(-1, Math.min(1, softLimit(left[i] ?? 0)));
    const r = Math.max(-1, Math.min(1, softLimit(right[i] ?? 0)));
    buffer.writeInt16LE(Math.round(l * 32_767), offset);
    buffer.writeInt16LE(Math.round(r * 32_767), offset + 2);
    offset += 4;
  }

  return buffer;
}

export interface DecodedWavPcm {
  sampleRate: number;
  numChannels: number;
  left: Float32Array;
  right: Float32Array;
  durationMs: number;
}

export function parseWavPcm(buffer: Buffer): DecodedWavPcm {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Invalid RIFF/WAVE header");
  }

  let sampleRate = DEFAULT_SAMPLE_RATE;
  let numChannels = 2;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  let cursor = 12;
  while (cursor + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", cursor, cursor + 4);
    const chunkSize = buffer.readUInt32LE(cursor + 4);
    const chunkStart = cursor + 8;

    if (chunkId === "fmt " && chunkStart + 16 <= buffer.length) {
      numChannels = buffer.readUInt16LE(chunkStart + 2);
      sampleRate = buffer.readUInt32LE(chunkStart + 4);
      bitsPerSample = buffer.readUInt16LE(chunkStart + 14);
    } else if (chunkId === "data") {
      dataOffset = chunkStart;
      dataSize = Math.min(chunkSize, buffer.length - chunkStart);
      break;
    }

    cursor = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || bitsPerSample !== 16 || (numChannels !== 1 && numChannels !== 2)) {
    throw new Error(`Unsupported WAV format (${bitsPerSample}-bit, ${numChannels}ch)`);
  }

  const bytesPerFrame = numChannels * 2;
  const frameCount = Math.floor(dataSize / bytesPerFrame);
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i += 1) {
    const pos = dataOffset + i * bytesPerFrame;
    const lSample = buffer.readInt16LE(pos) / 32_768;
    const rSample = numChannels === 2 ? buffer.readInt16LE(pos + 2) / 32_768 : lSample;
    left[i] = lSample;
    right[i] = rSample;
  }

  return {
    sampleRate,
    numChannels,
    left,
    right,
    durationMs: Math.round((frameCount / sampleRate) * 1000),
  };
}
