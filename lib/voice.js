import { call } from './gateway.js';
const V = ['/v1', ''];

export async function listen(cfg, audio, contentType) {
  if (cfg.mock) return 'Auntie, I will go to the gym tomorrow.';
  const res = await call('deepgram', cfg.deepgramBase, V, '/listen?model=nova-3&smart_format=true',
    { method: 'POST', headers: { 'content-type': contentType }, body: audio }, /json/);
  const j = await res.json();
  return (j.results?.channels?.[0]?.alternatives?.[0]?.transcript || '').trim();
}

export async function speak(cfg, text) {
  if (cfg.mock) return null;
  const res = await call('deepgram', cfg.deepgramBase, V, `/speak?model=${encodeURIComponent(cfg.voice)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 1900) }) }, /audio|octet-stream/);
  return Buffer.from(await res.arrayBuffer());
}
