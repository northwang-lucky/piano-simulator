// 16 位 PCM、立体声、48 kHz 小端 WAV 封装；纯函数，可在 Worker 中运行。

export const WAV_HEADER_BYTES = 44;
export const WAV_PCM_FORMAT = 1;
export const WAV_BITS_PER_SAMPLE = 16;

export function writeWavHeader(dataBytes: number, sampleRate: number, channels: number): Uint8Array {
  const header = new Uint8Array(WAV_HEADER_BYTES);
  const view = new DataView(header.buffer);
  const writeAscii = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) {
      header[offset + i] = text.charCodeAt(i);
    }
  };
  const byteRate = sampleRate * channels * (WAV_BITS_PER_SAMPLE / 8);
  const blockAlign = channels * (WAV_BITS_PER_SAMPLE / 8);
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, WAV_PCM_FORMAT, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, WAV_BITS_PER_SAMPLE, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);
  return header;
}

export function encodeWavPcm16(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const channelCount = channels.length;
  const frames = channels[0]?.length ?? 0;
  const dataBytes = frames * channelCount * (WAV_BITS_PER_SAMPLE / 8);
  const output = new Uint8Array(WAV_HEADER_BYTES + dataBytes);
  output.set(writeWavHeader(dataBytes, sampleRate, channelCount), 0);
  const view = new DataView(output.buffer);
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sample = channels[channel]?.[frame] ?? 0;
      const clamped = Math.min(1, Math.max(-1, sample));
      const pcm = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      view.setInt16(WAV_HEADER_BYTES + (frame * channelCount + channel) * 2, Math.round(pcm), true);
    }
  }
  return output;
}
