import { call } from './gateway.js';
const V = ['/v1', ''];

// The voices you can choose from. The first is the default.
export const VOICES = [
  { id: 'aura-2-athena-en', name: 'Classic', about: 'calm and knowing' },
  { id: 'aura-2-pandora-en', name: 'Tea and scones', about: 'British' },
  { id: 'aura-2-hera-en', name: 'Fireside', about: 'smooth and warm' },
  { id: 'aura-2-phoebe-en', name: 'Two sherries in', about: 'lively' },
];
export const SAMPLE = "Hello dear, it's your Auntie Tinsel. I have my needles, I have my notebook, and I have questions.";
// Mishearing one of these changes nothing worth asking about.
const SMALL = new Set("a an the and or but so to of in on at for with it it's is was i i'll i'm i've my me we you your that this oh um uh well yes yeah auntie tinsel will be do am are".split(' '));

// Phrases she hears a lot. Deepgram leans towards these when the audio is unclear.
const PHRASES = ['Auntie Tinsel', 'I promise', 'I will call', "I'll call", 'call my brother', 'call my sister', 'call my mum', 'call my dad', 'call my friend', 'go for a run', 'go to the gym', 'do the laundry', 'do the dishes', 'clean my room', 'study', 'homework', 'read a book', 'go to bed early', 'drink water', 'tomorrow', 'tonight', 'next week', 'I forgot', "I didn't", 'I did it', 'too windy', 'postpone'];

// Returns the words, plus whether she should double-check them with you.
export async function listen(cfg, audio, contentType, promises = []) {
  if (cfg.mock) return { text: 'Auntie, I will go to the gym tomorrow.', unsure: false, doubts: [] };
  const terms = [...new Set([...PHRASES, ...promises.slice(0, 15).map(p => p.split(' ').slice(0, 6).join(' '))])];
  const q = new URLSearchParams({ model: 'nova-3', language: 'en', smart_format: 'true' });
  terms.forEach(t => q.append('keyterm', t));
  const res = await call('deepgram', cfg.deepgramBase, V, `/listen?${q}`,
    { method: 'POST', headers: { 'content-type': contentType }, body: audio }, /json/);
  const best = (await res.json()).results?.channels?.[0]?.alternatives?.[0] || {};
  // The words she is least sure of, so the page can point at them.
  const doubts = (best.words || []).filter(w => (w.confidence ?? 1) < 0.6).map(w => (w.punctuated_word || w.word || '').replace(/[.,!?]+$/, '')).filter(w => w && !SMALL.has(w.toLowerCase())).slice(0, 5);
  return { text: (best.transcript || '').trim(), unsure: (best.confidence ?? 1) < 0.75 || doubts.length > 0, doubts };
}

export async function speak(cfg, text, voice = cfg.voice) {
  if (cfg.mock) return null;
  const res = await call('deepgram', cfg.deepgramBase, V, `/speak?model=${encodeURIComponent(voice)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1900) }) }, /audio|octet-stream/);
  return Buffer.from(await res.arrayBuffer());
}
