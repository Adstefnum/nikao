// Original placeholder soundtrack, synthesised from sine waves and noise (no samples, no licence needed).
// Heartbeat 60 -> 150 BPM over the tries, a rising drone, a soft "block" chime per block,
// then a calm pad for the prayer. Writes public/music-<id>.wav and src/beats-<id>.json
// (beat times, so the picture can pulse on the beat).
//   node scripts/music.mjs main      node scripts/music.mjs vpnShort
import { readFileSync, writeFileSync } from 'node:fs';

const id = process.argv[2] ?? 'main';
const tl = JSON.parse(readFileSync(new URL('../src/timeline.json', import.meta.url)));
const cut = tl[id];
const fps = tl.fps;
const SR = 44100;
const total = cut.total / fps;
const N = Math.ceil(total * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const s = (f) => f / fps;
const first = cut.tries[0];
const last = cut.tries[cut.tries.length - 1];
const tenseA = s(first.from);
const tenseB = s(last.from + last.dur);
const calmAt = s((cut.prayer ?? cut.end).from); // pad starts here
const beatStop = cut.phoneDown ? s(cut.phoneDown.from + cut.phoneDown.dur) : tenseB;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
function bpm(t) {
  if (t < tenseA) return 60;
  if (t < tenseB) return 60 + 90 * Math.pow((t - tenseA) / (tenseB - tenseA), 1.25);
  return 150 - 90 * clamp((t - tenseB) / Math.max(0.01, beatStop - tenseB)); // slows as he lets go
}

// Beat times.
const beats = [];
for (let t = id === 'main' ? 0.4 : 0.15; t < beatStop; t += 60 / bpm(t)) beats.push(+t.toFixed(4));

function add(buf, t0, len, fn, pan = 0) {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(len * SR);
  for (let i = 0; i < n && i0 + i < N; i++) {
    if (i0 + i < 0) continue;
    const v = fn(i / SR);
    L[i0 + i] += v * (1 - pan);
    R[i0 + i] += v * (1 + pan);
  }
}

// Heartbeat: "lub-dub", a low sine that drops in pitch.
function thump(t0, amp) {
  add(null, t0, 0.35, (t) => {
    const f = 38 + 42 * Math.exp(-t * 30);
    return amp * Math.sin(2 * Math.PI * f * t + 8 * (1 - Math.exp(-t * 30)) / 30) * Math.exp(-t * 13) * Math.min(1, t * 400);
  });
}
for (const b of beats) {
  const fade = b > tenseB ? 1 - 0.75 * clamp((b - tenseB) / (beatStop - tenseB)) : 1;
  const per = 60 / bpm(b);
  const amp = (0.55 + 0.35 * clamp((b - tenseA) / (tenseB - tenseA))) * fade;
  thump(b, amp);
  thump(b + Math.min(0.28, per * 0.32), amp * 0.62);
}

// Hi-hat ticks on the off-beat in the second half of the tries (adds urgency).
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
for (const b of beats) {
  const k = (b - tenseA) / (tenseB - tenseA);
  if (k < 0.45 || b > tenseB) continue;
  const per = 60 / bpm(b);
  add(null, b + per / 2, 0.05, (t) => 0.06 * k * rnd() * Math.exp(-t * 90), 0.3);
}

// Drone: three detuned partials that rise an octave over the tries.
const dA = tenseA - 2;
add(null, dA, tenseB - dA + 0.25, (t) => {
  const abs = dA + t;
  const k = clamp((abs - tenseA) / (tenseB - tenseA));
  const base = 55 * Math.pow(2, k); // A1 -> A2
  const env = clamp(t / 2) * (0.05 + 0.16 * k * k) * clamp((tenseB + 0.25 - abs) / 0.25);
  const ph = 2 * Math.PI * t;
  // phase from integrated frequency would be exact; small drift is fine for a drone
  const v = Math.sin(ph * base) + 0.5 * Math.sin(ph * base * 1.5 * 1.003) + 0.3 * Math.sin(ph * base * 2 * 0.997) + 0.15 * Math.sin(ph * base * 3);
  return env * v * (0.85 + 0.15 * Math.sin(ph * (1 + 5 * k)));
});

// Block chime: two soft bell partials each time a block screen appears; gets brighter each try.
cut.tries.forEach((tr, i) => {
  const t0 = s(tr.from + tr.blockAt);
  const f = 523.25 * Math.pow(2, i / 12 * 2);
  add(null, t0, 1.2, (t) => {
    const env = Math.exp(-t * 4) * Math.min(1, t * 300);
    return 0.13 * env * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * f * 2.01 * t) + 0.2 * Math.sin(2 * Math.PI * f * 3 * t));
  }, i % 2 ? 0.2 : -0.2);
});

// Partner alert: a rising two-note ping.
cut.tries.filter((t) => t.alert).forEach((tr) => {
  const t0 = s(tr.from + tr.blockAt + 22);
  [880, 1318.5].forEach((f, j) => add(null, t0 + j * 0.12, 0.6, (t) => 0.1 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) * Math.min(1, t * 300)));
});

// Calm pad: Cmaj9 -> Fmaj7 -> Cadd9, slow attack, gentle chorus.
const chords = [
  [130.81, 196.0, 246.94, 293.66, 329.63],
  [87.31, 174.61, 220.0, 261.63, 329.63],
  [130.81, 196.0, 261.63, 293.66, 392.0],
];
const padLen = total - calmAt;
const seg = padLen / chords.length;
chords.forEach((ch, ci) => {
  const t0 = calmAt + ci * seg - (ci ? 1.2 : 0);
  const len = seg + (ci ? 1.2 : 0) + (ci === chords.length - 1 ? 0 : 1.2);
  ch.forEach((f, j) => {
    add(null, t0, len, (t) => {
      const att = ci === 0 ? 2.5 : 1.2;
      let env = clamp(t / att) * clamp((len - t) / 1.2);
      if (ci === chords.length - 1) env = clamp(t / att) * clamp((len - t) / 2.5);
      const ph = 2 * Math.PI * f * t;
      return 0.045 * env * (Math.sin(ph) + 0.5 * Math.sin(ph * 1.004 + j) + 0.15 * Math.sin(ph * 2));
    }, (j - 2) * 0.15);
  });
});

// Master: soft clip, normalise, 16-bit stereo WAV.
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh(L[i] * 1.2);
  R[i] = Math.tanh(R[i] * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const g = 0.89 / peak;
const out = Buffer.alloc(44 + N * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVE', 8);
out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  out.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4);
  out.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4);
}
writeFileSync(new URL(`../public/music-${id}.wav`, import.meta.url), out);
writeFileSync(new URL(`../src/beats-${id}.json`, import.meta.url), JSON.stringify(beats));
console.log(`music-${id}.wav  ${total.toFixed(1)} s, ${beats.length} beats`);
