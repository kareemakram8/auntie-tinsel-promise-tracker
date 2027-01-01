import test from 'node:test';
import assert from 'node:assert/strict';
import { call, hosted, _reset } from '../lib/gateway.js';
test('a backup copy sends its own keys, each only to its own service', async () => {
  const real = globalThis.fetch, seen = []; _reset(); assert.equal(hosted(), false);
  process.env.OPENROUTER_API_KEY = 'or-test'; process.env.DEEPGRAM_API_KEY = ' dg-test\n';
  globalThis.fetch = async (u, o) => { seen.push([u, o.headers]); return new Response('{}', { headers: { 'content-type': 'application/json' } }); };
  try {
    assert.equal(hosted(), true);
    await call('openrouter', '', ['/api/v1', '/v1', ''], '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' } }, /json/);
    await call('deepgram', '', ['/v1', ''], '/listen?x=1', { method: 'POST', headers: { 'content-type': 'audio/webm' } }, /json/);
    _reset(); await call('openrouter', 'http://stub', [''], '/x', { headers: {} }, /json/);
  } finally { globalThis.fetch = real; delete process.env.OPENROUTER_API_KEY; delete process.env.DEEPGRAM_API_KEY; _reset(); }
  assert.deepEqual(seen[0], ['https://openrouter.ai/api/v1/chat/completions', { 'content-type': 'application/json', authorization: 'Bearer or-test' }]);
  assert.deepEqual(seen[1], ['https://api.deepgram.com/v1/listen?x=1', { 'content-type': 'audio/webm', authorization: 'Token dg-test' }]);
  assert.equal(seen[2][1].authorization, undefined, 'an address given by hand gets no key'); assert.equal(hosted(), false);
});
