import { call } from './gateway.js';
const V = ['/v1', ''];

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
  const doubts = (best.words || []).filter(w => (w.confidence ?? 1) < 0.6).map(w => w.punctuated_word || w.word || '').filter(Boolean).slice(0, 5);
  return { text: (best.transcript || '').trim(), unsure: (best.confidence ?? 1) < 0.9 || doubts.length > 0, doubts };
}

export async function speak(cfg, text) {
  if (cfg.mock) return null;
  const res = await call('deepgram', cfg.deepgramBase, V, `/speak?model=${encodeURIComponent(cfg.voice)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1900) }) }, /audio|octet-stream/);
  return Buffer.from(await res.arrayBuffer());
}
