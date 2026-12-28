#!/usr/bin/env node
// Puts sound under a film: a quiet bed of chords, and a tick on every tap.
//
//   node sound.mjs out/raw.mp4 out/final.mp4 [--no-music]
//
// Everything is worked out here from sine waves, so there is no track to
// license. The picture is copied, not encoded again. Needs ffmpeg.
import {existsSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const [input, output] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const music = !process.argv.includes('--no-music');
const list = input?.replace(/\.mp4$/, '') + '.events.json';
if (!input || !output || !existsSync(input) || !existsSync(list)) {
  console.error('sound: usage: sound.mjs <raw.mp4> <final.mp4>, with the .events.json film.mjs wrote beside it');
  process.exit(1);
}
const {duration, events} = JSON.parse(readFileSync(list, 'utf8'));
const SR = 44100, N = Math.ceil(duration * SR), L = new Float64Array(N), R = new Float64Array(N);
const add = (at, len, gain, pan, f) => {
  const from = Math.round(at * SR), count = Math.min(Math.round(len * SR), N - from);
  for (let i = 0; i < count; i++) { const v = f(i / SR) * gain; L[from + i] += v * (1 - pan / 2); R[from + i] += v * (1 + pan / 2); }
};
const sin = (f, t) => Math.sin(2 * Math.PI * f * t), hz = m => 440 * 2 ** ((m - 69) / 12);
if (music) {
  const bar = (60 / 92) * 4, chords = [[45, [57, 60, 64, 67]], [41, [57, 60, 65, 69]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 69]]];
  const pad = (f, len, a, r) => t => (sin(f, t) + 0.25 * sin(2 * f, t) + 0.08 * sin(3 * f, t)) * Math.min(1, t / a) * Math.min(1, (len - t) / r);
  const pluck = f => t => (sin(f, t) + 0.3 * sin(2 * f, t)) * Math.exp(-5.5 * t) * Math.min(1, t / 0.004);
  for (let b = 0; b * bar < duration; b++) {
    const [low, notes] = chords[b % 4];
    notes.forEach((m, i) => add(b * bar, bar * 1.15, 0.03, (i - 1.5) / 3, pad(hz(m), bar * 1.15, 0.5, 0.7)));
    add(b * bar, bar * 0.95, 0.07, 0, pad(hz(low), bar * 0.95, 0.03, 0.4));
    if (b > 1) [0, 2, 3, 5, 6].forEach((q, i) => add(b * bar + (q * bar) / 8, 0.9, 0.045, i % 2 ? -0.5 : 0.5, pluck(hz(notes[(i * 2 + b) % 4] + 12))));
  }
  const out = Math.min(2.8, duration / 2) * SR, inn = SR / 2;
  for (let i = 0; i < N; i++) { const g = Math.min(1, i / inn) * Math.min(1, (N - i) / out) ** 1.5; L[i] *= g; R[i] *= g; }
}
const tick = t => sin(1500, t) * Math.exp(-140 * t) + 0.5 * sin(420, t) * Math.exp(-90 * t);
const beep = t => sin(1980, t) * Math.min(1, t / 0.004) * Math.min(1, (0.13 - t) / 0.02);
for (const [at, name] of events) name === 'beep' ? add(at, 0.13, 0.12, 0, beep) : add(at, 0.05, name === 'key' ? 0.06 : 0.16, 0, tick);
let peak = 1e-9;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { wav.writeInt16LE(Math.round((L[i] / peak) * 0.6 * 32767), 44 + i * 4); wav.writeInt16LE(Math.round((R[i] / peak) * 0.6 * 32767), 46 + i * 4); }
const tmp = output.replace(/\.mp4$/, '') + '.part.mp4', wavFile = tmp + '.wav';
writeFileSync(wavFile, wav);
const run = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-i', wavFile, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', tmp], {stdio: 'inherit'});
rmSync(wavFile, {force: true});
if (run.status !== 0) { console.error('sound: ffmpeg could not finish it'); process.exit(1); }
renameSync(tmp, output);
console.log(`sound: ${output}`);
