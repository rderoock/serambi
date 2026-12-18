// Audio helpers for the exporters: decode any recording to 16 kHz mono PCM with ffmpeg, cut and join it, write WAV.
// ffmpeg is needed only for decoding. Cutting, joining and the WAV header are plain code.
import { spawnSync } from "node:child_process";

export const RATE = 16000;
export function haveFfmpeg() { return spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0; }

// Whole file to signed 16-bit little-endian PCM at 16 kHz, mono.
export function decodePcm(path) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-nostdin", "-i", path, "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-"], { maxBuffer: 1 << 30 });
  if (r.error) throw new Error(`ffmpeg could not be run: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`ffmpeg could not read ${path}: ${String(r.stderr).split("\n")[0]}`);
  return r.stdout;
}
export const pcmMs = (pcm) => Math.round((pcm.length / 2 / RATE) * 1000);
export const silence = (ms) => Buffer.alloc(Math.round((ms / 1000) * RATE) * 2);
export function slice(pcm, startMs, endMs) {
  const a = Math.max(0, Math.round((startMs / 1000) * RATE)) * 2, b = Math.min(pcm.length, Math.round((endMs / 1000) * RATE) * 2);
  return pcm.subarray(a, Math.max(a, b));
}
export function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
