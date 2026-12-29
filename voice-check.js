// Measures how well she hears. Run it inside the Sprite: node voice-check.js
// It speaks test promises with Deepgram voices in four accents, at different
// speeds and with added noise, then lets the real Auntie react to what she heard
// and checks what she would have written down. It uses throwaway memories, and
// makes about 90 small Deepgram calls and 40 small model calls.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './lib/config.js';
import { call } from './lib/gateway.js';
import { listen, key } from './lib/voice.js';
import { hear } from './lib/auntie.js';
import { Store } from './lib/store.js';

// What she should end up with. Both start with one open promise: go for a run.
const LINES = [
  ['I will call my brother tomorrow.', s => s.promises.length === 2 && /call.*brother/i.test(s.promises[1].text) && s.promises[0].status === 'open'],
  ["I didn't go for a run, it was too windy.", s => s.promises.length === 1 && s.promises[0].status === 'broken'],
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
  const n = { right: 0, asked: 0, nothing: 0, WRONG: 0 }, root = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-ears-')), jobs = [], by = {}; let needless = 0;
  for (const [accent, voice] of VOICES) for (const [line, good] of LINES) for (const c of CASES) jobs.push({ accent, voice, line, good, c });
  const spoken = new Map();
  const say = (voice, line) => { const k = voice + line; if (!spoken.has(k)) spoken.set(k, (async () => {
    const res = await call('deepgram', cfg.deepgramBase, ['/v1', ''], `/speak?model=${voice}&encoding=linear16&sample_rate=${RATE}&container=none`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: line }) }, /audio|octet-stream/);
    const raw = new Uint8Array(await res.arrayBuffer()); return new Int16Array(raw.buffer, 0, raw.length >> 1); })()); return spoken.get(k); };
  const one = async ({ accent, voice, line, good, c: [name, speed, noise] }, i) => {
    const dir = path.join(root, String(i)); fs.mkdirSync(dir); const st = new Store(dir, cfg.timezone);
    st.apply([{ type: 'add_promise', text: 'go for a run' }]); const was = JSON.stringify(st.read().promises);
    const heard = await listen(cfg, wav(distort(await say(voice, line), speed, noise)), 'audio/wav', ['go for a run']);
    const out = heard.text ? await hear(cfg, st, heard.text, heard) : { unclear: true, message: { text: '(heard nothing)' } }, now = st.read();
    const result = out.unclear ? 'asked' : good(now) ? 'right' : JSON.stringify(now.promises) === was ? 'nothing' : 'WRONG';
    n[result]++; (by[name] ??= { right: 0, asked: 0, nothing: 0, WRONG: 0 })[result]++;
    const fine = key(heard.text).join(' ') === key(line).join(' ');
    if (result === 'asked' && fine) needless++;
    const why = result === 'asked' ? ` [${heard.unsure ? 'audio' : 'brain'}${fine ? ', needless' : ''}]` : '';
    log(`${result.padEnd(7)} ${accent}, ${name}${why}: heard "${heard.text}"${heard.also ? ` / "${heard.also}"` : ''}${result === 'right' ? '' : `\n          wanted "${line}"\n          she said: ${out.message.text}`}`);
  };
  const list = [...jobs.entries()];
  await Promise.all(Array.from({ length: 4 }, async () => { while (list.length) { const [i, j] = list.shift(); try { await one(j, i); } catch (e) { log(`error   ${j.accent}, ${j.c[0]}: ${e.message}`); } } }));
  fs.rmSync(root, { recursive: true, force: true });
  log('');
  for (const [c] of CASES) if (by[c]) log(`${c.padEnd(12)} ${by[c].right} right, ${by[c].asked} asked, ${by[c].nothing} nothing, ${by[c].WRONG} WRONG`);
  log(`She asked ${needless} times when she had heard every important word correctly.`);
  log(`Of ${jobs.length}: ${n.right} right, ${n.asked} she asked first, ${n.nothing} nothing written down, ${n.WRONG} written down WRONG.`);
  return n;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) run(loadConfig()).catch(e => { console.error(e.message); process.exit(1); });
