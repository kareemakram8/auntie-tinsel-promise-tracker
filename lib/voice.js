import { call } from './gateway.js';
const V = ['/v1', ''];

// The voices you can choose from. The first is the default.
export const VOICES = [
  { id: 'aura-2-athena-en', name: 'Classic', about: 'calm and knowing' },
  { id: 'aura-2-pandora-en', name: 'Tea and scones', about: 'British' },
  { id: 'aura-2-hera-en', name: 'Fireside', about: 'smooth and warm' },
  { id: 'aura-2-phoebe-en', name: 'Two sherries in', about: 'lively' },
];
// Read aloud by you, to find out how well she hears your voice.
export const HEARING = ['I will call my brother tomorrow.', 'I will go for a run on Friday.', "I didn't go for a run, it was too windy.", "I'll read a book on Sunday instead.", 'I did it, I cleaned the kitchen.', 'I will call, no, I will text my sister tonight.'];
export const SAMPLE = "Hello dear, it's your Auntie Tinsel. I have my needles, I have my notebook, and I have questions.";
// Mishearing one of these changes nothing worth asking about.
const SMALL = new Set("a an the and or but so to of in on at for with it it's is was i i'll i'm i've my me we you your that this oh um uh well yes yeah auntie tinsel will be do am are".split(' '));

// Phrases she hears a lot. Deepgram leans towards these when the audio is unclear.
const PHRASES = ['Auntie Tinsel', 'I promise', 'I will call', "I'll call", 'call my brother', 'call my sister', 'call my mum', 'call my dad', 'call my friend', 'go for a run', 'go to the gym', 'do the laundry', 'do the dishes', 'clean my room', 'study', 'homework', 'read a book', 'go to bed early', 'drink water', 'tomorrow', 'tonight', 'next week', 'I forgot', "I didn't", 'I did it', 'too windy', 'postpone'];

export const key = t => t.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).filter(w => w && !SMALL.has(w));
// "I can go for a run, it was too windy": an excuse with its "didn't" missing.
export const lostNot = t => /\b(was|were) (too|so)\b/i.test(t) && !/n't\b|\b(not|never|forgot|skipped|missed|instead)\b/i.test(t) && /\b(can|will|think|go|do|call|read)\b|'ll\b/i.test(t);

async function transcribe(cfg, audio, contentType, params) {
  const q = new URLSearchParams({ language: 'en', smart_format: 'true' });
  for (const [k, v] of params) q.append(k, v);
  const res = await call('deepgram', cfg.deepgramBase, V, `/listen?${q}`,
    { method: 'POST', headers: { 'content-type': contentType }, body: audio }, /json/);
  return (await res.json()).results?.channels?.[0]?.alternatives?.[0] || {};
}

// Two different models listen at once. Returns the words, the words she is
// least sure of, and the second hearing when it differs in anything that matters.
export async function listen(cfg, audio, contentType, promises = []) {
  if (cfg.mock) return { text: 'Auntie, I will go to the gym tomorrow.', unsure: false, doubts: [], also: '' };
  const terms = [...new Set([...PHRASES, ...promises.slice(0, 15).map(p => p.split(' ').slice(0, 6).join(' '))])];
  const main = transcribe(cfg, audio, contentType, [['model', 'nova-3'], ...terms.map(t => ['keyterm', t])]);
  const extra = transcribe(cfg, audio, contentType, [['model', 'nova-2']]).catch(() => ({}));
  // The second listener gets a moment to catch up, but never holds up the conversation.
  const best = await main, second = await Promise.race([extra, new Promise(r => setTimeout(r, 1200, {}))]);
  const doubts = (best.words || []).filter(w => (w.confidence ?? 1) < 0.6).map(w => (w.punctuated_word || w.word || '').replace(/[.,!?]+$/, '')).filter(w => w && !SMALL.has(w.toLowerCase())).slice(0, 5);
  const text = (best.transcript || '').trim(), other = (second.transcript || '').trim();
  // Two models that agree settle any doubt: both are unlikely to invent the same words.
  const agree = Boolean(other) && key(other).join(' ') === key(text).join(' ');
  // So does naming a promise she already has, as long as both heard the same yes or no.
  const not = t => /n't\b|\b(not|never|no)\b/i.test(t), mine = new Set(key(text));
  const familiar = not(text) === not(other) && promises.some(p => key(p).length > 0 && key(p).every(w => mine.has(w)));
  const shaky = !agree && !(familiar && !doubts.length) && ((best.confidence ?? 1) < 0.75 || doubts.length > 0);
  return { text, unsure: shaky || lostNot(text), doubts: shaky ? doubts : [], also: other && !agree && !familiar ? other : '' };
}

// Speech arrives only once a whole clip is finished, so a reply is spoken in
// pieces: a short first one that comes back fast, then the rest. Too short a first
// piece is over before the second is ready, and she would stop in mid-thought.
export function pieces(text) {
  const all = text.match(/[^.!?]+(?:[.!?]+["'\u201d]?|$)\s*/g)?.map(s => s.trim()).filter(Boolean) || [text], out = [];
  for (const s of all) {
    const last = out.at(-1);
    if (last && (last.length < 36 || (out.length > 1 && last.length + s.length < 220))) out[out.length - 1] = `${last} ${s}`; else out.push(s);
  }
  return out;
}

export async function speak(cfg, text, voice = cfg.voice) {
  if (cfg.mock) return null;
  const res = await call('deepgram', cfg.deepgramBase, V, `/speak?model=${encodeURIComponent(voice)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1900) }) }, /audio|octet-stream/);
  return Buffer.from(await res.arrayBuffer());
}
