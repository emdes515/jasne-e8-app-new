// Generates public/assets/sfx/*.wav (12 UI sounds). Deterministic. Run: npm run sfx
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sfx');
const TAU = Math.PI * 2;

let seed = 1337;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

// Additive voice: partials [ratio, amp, decaySec]; soft attack.
const VOICES = {
  bell: [[1, 1, 0.5], [2.76, 0.35, 0.22], [5.4, 0.15, 0.12], [0.5, 0.25, 0.45]],
  marimba: [[1, 1, 0.22], [4, 0.28, 0.07], [10, 0.08, 0.03]],
  glass: [[1, 1, 0.35], [3, 0.2, 0.15], [4.2, 0.12, 0.1]],
  soft: [[1, 1, 0.3], [2, 0.12, 0.15]],
};

function note(out, t0, f, dur, voice = 'bell', gain = 0.5, glideTo = null) {
  const start = Math.floor(t0 * SR);
  const n = Math.min(Math.floor(dur * SR), out.length - start);
  for (const [r, a, d] of VOICES[voice]) {
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const fr = glideTo ? f * Math.pow(glideTo / f, i / n) : f;
      ph += (TAU * fr * r) / SR;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / d);
      out[start + i] += Math.sin(ph) * a * env * gain;
    }
  }
}

function lowpass(x, cutoff) {
  const a = 1 - Math.exp((-TAU * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y);
}

// Schroeder reverb (4 combs + 2 allpass), wet mix 0..1
function reverb(x, wet, size = 1) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.floor(d * size));
  const wetBuf = new Float32Array(x.length);
  for (const d of combs) {
    const line = new Float32Array(d);
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const o = line[p];
      line[p] = x[i] + o * 0.78;
      wetBuf[i] += o * 0.25;
      p = (p + 1) % d;
    }
  }
  for (const d of [225, 556]) {
    const line = new Float32Array(d);
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const o = line[p];
      const v = wetBuf[i] + o * 0.5;
      line[p] = v;
      wetBuf[i] = o - v * 0.5;
      p = (p + 1) % d;
    }
  }
  for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - wet * 0.5) + wetBuf[i] * wet;
}

function click(out, t0, amp, ms = 3, cutoff = 4000) {
  const s = Math.floor(t0 * SR);
  const n = Math.floor((ms / 1000) * SR);
  const tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) tmp[i] = rnd() * Math.exp((-i / n) * 5) * amp;
  lowpass(tmp, cutoff);
  for (let i = 0; i < n; i++) out[s + i] += tmp[i];
}

// peak -> targetDb, 2 ms fade-in, fade-out, trim trailing silence
function finish(x, peakDb, fadeOutMs = 15) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const g = Math.pow(10, peakDb / 20) / (peak || 1);
  let end = x.length;
  while (end > 0 && Math.abs(x[end - 1] * g) < 0.0005) end--;
  const y = x.slice(0, Math.max(end, 64));
  for (let i = 0; i < y.length; i++) y[i] *= g;
  const fi = Math.floor(0.002 * SR);
  for (let i = 0; i < fi; i++) y[i] *= i / fi;
  const fo = Math.min(y.length, Math.floor((fadeOutMs / 1000) * SR));
  for (let i = 0; i < fo; i++) y[y.length - 1 - i] *= i / fo;
  return y;
}

function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

// Pitch map (C major): C5=72 E5=76 G5=79 C6=84
const C5 = 72, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79, A5 = 81, B5 = 83, C6 = 84, E6 = 88;

const S = {
  tap: () => { const o = buf(0.07); note(o, 0, 620, 0.05, 'soft', 0.5, 380); click(o, 0, 0.25); return finish(o, -9, 12); },
  tabSwitch: () => { const o = buf(0.1); note(o, 0, 560, 0.08, 'soft', 0.5, 860); return finish(o, -8, 20); },
  correct: () => {
    const o = buf(0.55);
    note(o, 0, hz(C5), 0.3, 'marimba', 0.55); note(o, 0, hz(C5), 0.3, 'glass', 0.25);
    note(o, 0.085, hz(E5), 0.4, 'marimba', 0.6); note(o, 0.085, hz(E5), 0.4, 'glass', 0.3);
    reverb(o, 0.18); return finish(o, -3, 40);
  },
  wrong: () => {
    const o = buf(0.5);
    note(o, 0, 233, 0.2, 'soft', 0.6, 205); note(o, 0.11, 185, 0.3, 'soft', 0.6, 155);
    lowpass(o, 1400); return finish(o, -5, 40);
  },
  comboUp: () => {
    const o = buf(0.75);
    [D5, Fs5, A5, 86].forEach((m, i) => note(o, i * 0.06, hz(m), 0.35, 'glass', 0.5 + i * 0.05));
    reverb(o, 0.22); return finish(o, -3, 50);
  },
  bookmark: () => {
    const o = buf(0.3);
    note(o, 0, hz(G5), 0.18, 'bell', 0.5); note(o, 0.06, hz(C6), 0.22, 'bell', 0.5);
    reverb(o, 0.12); return finish(o, -5, 40);
  },
  coin: () => {
    const o = buf(0.5);
    note(o, 0, hz(B5), 0.12, 'bell', 0.55); note(o, 0.07, hz(E6), 0.4, 'bell', 0.6);
    reverb(o, 0.1); return finish(o, -3, 50);
  },
  heartLoss: () => {
    const o = buf(0.5);
    note(o, 0, 300, 0.35, 'soft', 0.7, 110); note(o, 0, 150, 0.3, 'soft', 0.3, 70);
    lowpass(o, 900); return finish(o, -4, 60);
  },
  heartRestore: () => {
    const o = buf(0.8);
    [C5, E5, G5].forEach((m, i) => note(o, i * 0.08, hz(m), 0.5, 'glass', 0.5));
    note(o, 0.1, hz(C5 - 12), 0.6, 'soft', 0.25);
    reverb(o, 0.25); return finish(o, -3, 80);
  },
  purchase: () => {
    const o = buf(1.0);
    [C5, E5, G5, C6].forEach((m, i) => note(o, i * 0.07, hz(m), 0.55, i === 3 ? 'bell' : 'marimba', 0.5));
    note(o, 0.21, hz(C6 + 12), 0.4, 'glass', 0.18);
    reverb(o, 0.22); return finish(o, -3, 100);
  },
  rankUp: () => {
    const o = buf(2.0);
    [C5, E5, G5, C6].forEach((m, i) => note(o, i * 0.09, hz(m), 0.5, 'marimba', 0.45));
    [C5, E5, G5, C6, E6].forEach((m) => { note(o, 0.4, hz(m), 1.4, 'bell', 0.3); });
    note(o, 0.4, hz(C5 - 12), 1.2, 'soft', 0.3);
    reverb(o, 0.3, 1.2); return finish(o, -2, 200);
  },
  timerWarning: () => {
    const o = buf(0.3);
    note(o, 0, 880, 0.08, 'glass', 0.6); note(o, 0.13, 880, 0.08, 'glass', 0.6);
    return finish(o, -5, 15);
  },
};

mkdirSync(OUT, { recursive: true });
for (const [name, fn] of Object.entries(S)) {
  const x = fn();
  const file = join(OUT, `${name}.wav`);
  writeFileSync(file, wav(x));
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  console.log(`${name.padEnd(13)} ${(x.length / SR * 1000).toFixed(0).padStart(5)} ms  peak ${(20 * Math.log10(pk)).toFixed(1)} dBFS  ${(x.length * 2 / 1024).toFixed(0)} KB`);
}

// ElevenLabs-generated files (scripts/sfx-eleven/) override the synthesized ones of the same name.
import { readdirSync, copyFileSync, existsSync } from 'node:fs';
const ELEVEN = join(dirname(fileURLToPath(import.meta.url)), 'sfx-eleven');
if (existsSync(ELEVEN)) for (const f of readdirSync(ELEVEN)) { copyFileSync(join(ELEVEN, f), join(OUT, f)); console.log(`override ${f} (ElevenLabs)`); }
