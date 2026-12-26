const HEADER_BYTES = 44;

/** Wraps 16-bit mono sound in a WAV file, which every speech engine reads. */
export function toWav(chunks: Int16Array[], sampleRate: number): Uint8Array<ArrayBuffer> {
  const samples = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const bytes = new Uint8Array(HEADER_BYTES + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((letter, index) => view.setUint8(offset + index, letter.charCodeAt(0)));

  text(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // Length of the format part
  view.setUint16(20, 1, true); // Uncompressed
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Bytes per second
  view.setUint16(32, 2, true); // Bytes per sample
  view.setUint16(34, 16, true); // Bits per sample
  text(36, "data");
  view.setUint32(40, samples * 2, true);

  let offset = HEADER_BYTES;
  for (const chunk of chunks) {
    bytes.set(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength), offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
