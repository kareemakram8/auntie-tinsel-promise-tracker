// Measures how well she hears. Run it inside the Sprite: node voice-check.js
// It speaks test promises with Deepgram voices in four accents, at different
// speeds and with added noise, then checks what comes back. It makes 48 small
// paid Deepgram calls and does not touch your promises.
import { pathToFileURL } from 'node:url';
import { loadConfig } from './lib/config.js';
import { call } from './lib/gateway.js';
import { listen } from './lib/voice.js';

const LINES = [
  ['I will call my brother tomorrow.', ['call', 'brother', 'tomorrow']],
  ["I didn't go for a run, it was too windy.", ["didn't", 'run', 'windy']],
];
const VOICES = [['American', 'aura-2-athena-en'], ['British', 'aura-2-draco-en'], ['Australian', 'aura-2-theia-en'], ['Filipino', 'aura-2-amalthea-en']];
const CASES = [['normal', 1, 0], ['fast', 1.3, 0], ['slow', 0.8, 0], ['light noise', 1, 0.15], ['heavy noise', 1, 0.5]];
const RATE = 16000;

// Changes speed by resampling and adds noise at a share of the speech's own loudness.
export function distort(pcm, speed, noise) {
  const loud = Math.sqrt(pcm.reduce((n, v) => n + v * v, 0) / Math.max(1, pcm.length));
  const out = new Int16Array(Math.floor(pcm.length / speed));
  for (let i = 0; i < out.length; i++) {
    const at = i * speed, j = Math.floor(at), a = pcm[j] ?? 0, b = pcm[j + 1] ?? a;
    const v = a + (b - a) * (at - j) + (Math.random() * 2 - 1) * Math.sqrt(3) * loud * noise;
    out[i] = Math.max(-32768, Math.min(32767, v));
  }
  return out;
}
export function wav(pcm) {
  const h = Buffer.alloc(44), size = pcm.length * 2;
  h.write('RIFF', 0); h.writeUInt32LE(36 + size, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(size, 40);
  return Buffer.concat([h, Buffer.from(pcm.buffer, pcm.byteOffset, size)]);
}

export async function run(cfg, log = console.log) {
  const n = { right: 0, caught: 0, missed: 0 };
  for (const [accent, voice] of VOICES) for (const [line, keys] of LINES) {
    const res = await call('deepgram', cfg.deepgramBase, ['/v1', ''], `/speak?model=${voice}&encoding=linear16&sample_rate=${RATE}&container=none`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: line }) }, /audio|octet-stream/);
    const raw = new Uint8Array(await res.arrayBuffer()), pcm = new Int16Array(raw.buffer, 0, raw.length >> 1);
    for (const [name, speed, noise] of CASES) {
      const heard = await listen(cfg, wav(distort(pcm, speed, noise)), 'audio/wav');
      const got = heard.text.toLowerCase().replace(/did not/g, "didn't"), ok = keys.every(k => got.includes(k));
      const result = ok ? 'right' : heard.unsure || !heard.text ? 'caught' : 'missed';
      n[result]++;
      log(`${result.padEnd(7)} ${accent}, ${name}: "${heard.text}"${heard.unsure ? ' (she would ask you to check)' : ''}`);
    }
  }
  log(`\n${n.right} right, ${n.caught} wrong but she would ask first, ${n.missed} wrong and unnoticed by the speech check.`);
  return n;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) run(loadConfig()).catch(e => { console.error(e.message); process.exit(1); });
