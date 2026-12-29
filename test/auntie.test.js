import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { Store, validDay } from '../lib/store.js';
import { parse, nag, think } from '../lib/auntie.js';
import { sweater, ugliness } from '../lib/sweater.js';
import { _reset } from '../lib/gateway.js';
import { createServer } from '../server.js';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-'));
const cfg = o => ({ dataDir: dir(), secret: 's', passcode: 'cocoa', timezone: 'Africa/Cairo', model: 'm', voice: 'v', dailyLimit: 50, demo: true, mock: false, ...o });
const up = s => new Promise(r => s.listen(0, () => r(`http://localhost:${s.address().port}`)));

test('promises: add, postpone, break, and refuse nonsense', () => {
  const st = new Store(dir(), 'UTC'), t = st.today();
  st.apply([{ type: 'add_promise', text: 'call mum', due: '2020-01-01' }, { type: 'add_promise', text: 'Call Mum' }, { type: 'resolve', id: 'nope', outcome: 'kept' }, null, { type: 'drop_table' }]);
  let s = st.read(); assert.equal(s.promises.length, 1); assert.equal(s.promises[0].due, t); assert.equal(s.rows.length, 0);
  const id = s.promises[0].id;
  st.apply([{ type: 'reschedule', id, due: '2020-01-01' }]); assert.equal(st.read().rows.length, 0);
  st.apply([{ type: 'reschedule', id, due: '2099-01-01', excuse: 'rain' }]);
  st.apply([{ type: 'resolve', id, outcome: 'broken', excuse: 'more rain' }]); st.apply([{ type: 'resolve', id, outcome: 'kept' }]);
  s = st.read(); assert.deepEqual(s.rows.map(r => r.kind), ['excuse', 'broken']); assert.equal(s.promises[0].excuses.length, 2);
  assert.equal(validDay('2026-02-30'), false);
});
test('nags once per day, again after a skipped day', async () => {
  const c = cfg({ mock: true }), st = new Store(c.dataDir, c.timezone);
  assert.equal(await nag(c, st), null);
  st.apply([{ type: 'add_promise', text: 'go to the gym' }]);
  assert.ok((await nag(c, st)).unread); assert.equal(await nag(c, st), null);
  st.update(s => { s.dayOffset++; }); assert.ok(await nag(c, st));
});
test('reads fenced JSON, rejects junk', () => {
  assert.equal(parse('```json\n{"reply":"Hi","mood":"weird"}\n```').mood, 'cheerful');
  assert.throws(() => parse('hello')); assert.throws(() => parse('{"reply":""}'));
});
test('sweater is repeatable, escaped and scored', () => {
  const rows = ['kept', 'broken', 'excuse'].map((kind, i) => ({ kind, seed: i + 1, text: '<script>x', note: '', day: '2026-12-29' }));
  assert.equal(sweater(rows), sweater(rows)); assert.ok(!sweater(rows).includes('<script>')); assert.equal(ugliness(rows), 47);
  assert.ok(sweater([]).startsWith('<svg'));
});
test('full voice turn through fake connectors, with no credentials sent', async () => {
  _reset(); const seen = [];
  const gate = http.createServer(async (q, r) => {
    const b = []; for await (const c of q) b.push(c); const raw = Buffer.concat(b);
    seen.push({ url: q.url, auth: q.headers.authorization, raw: raw.toString() });
    const j = o => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)); };
    if (q.url.startsWith('/dg/v1/listen')) return j({ results: { channels: [{ alternatives: [{ transcript: "I'll call my brother today", confidence: seen.length === 1 ? 0.5 : 0.99, words: [{ confidence: 0.95 }] }] }] } });
    if (q.url.startsWith('/dg/v1/speak')) { r.setHeader('content-type', 'audio/mpeg'); return r.end('mp3!'); }
    if (q.url === '/or/v1/chat/completions') return j({ choices: [{ message: { content: '{"reply":"Lovely.","mood":"cheerful","actions":[{"type":"add_promise","text":"call my brother"}]}' } }] });
    r.statusCode = 404; r.end('no');
  });
  const g = await up(gate), srv = createServer(cfg({ deepgramBase: g + '/dg', openrouterBase: g + '/or' })), u = await up(srv);
  try {
    const h = { 'x-auntie': '1' };
    assert.equal((await fetch(u + '/api/state')).status, 401);
    assert.equal((await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"x"}' })).status, 401);
    assert.equal((await fetch(u + '/api/login', { method: 'POST', body: '{"passcode":"cocoa"}' })).status, 403);
    const cookie = (await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"cocoa"}' })).headers.get('set-cookie').split(';')[0];
    const voice = () => fetch(u + '/api/voice', { method: 'POST', headers: { ...h, cookie, 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(500) });
    assert.equal((await (await voice()).json()).unsure, true); assert.equal((await (await fetch(u + '/api/state', { headers: { cookie } })).json()).promises.length, 0);
    assert.ok(new URL('http://x' + seen[0].url).searchParams.getAll('keyterm').includes('call my brother'));
    const res = await fetch(u + '/api/voice', { method: 'POST', headers: { ...h, cookie, 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(500) });
    const out = await res.json(); assert.equal(res.status, 200, JSON.stringify(out));
    assert.equal(out.state.promises[0].text, 'call my brother');
    assert.equal(await (await fetch(u + '/api/speech/' + out.message.id, { headers: { cookie } })).text(), 'mp3!');
    const undo = () => fetch(u + '/api/undo', { method: 'POST', headers: { ...h, cookie } });
    const undone = await (await undo()).json(); assert.equal(undone.state.promises.length, 0); assert.equal(undone.state.messages.length, 0); assert.equal((await undo()).status, 409);
    assert.ok(seen.every(x => !x.auth)); assert.ok(seen.some(x => x.url.startsWith('/or/api/v1')));
  } finally { gate.close(); srv.close(); _reset(); }
});
test('daily limit stops spending', async () => {
  const srv = createServer(cfg({ mock: true, dailyLimit: 1 })), u = await up(srv), h = { 'x-auntie': '1' };
  try {
    const cookie = (await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"cocoa"}' })).headers.get('set-cookie').split(';')[0];
    const say = () => fetch(u + '/api/say', { method: 'POST', headers: { ...h, cookie }, body: '{"text":"hello"}' });
    assert.equal((await say()).status, 200); assert.equal((await say()).status, 429);
  } finally { srv.close(); }
});
test('recovers when the model answers in plain text or a try is refused', async () => {
  _reset(); const bodies = [];
  const gate = http.createServer(async (q, r) => {
    const b = []; for await (const c of q) b.push(c); bodies.push(JSON.parse(Buffer.concat(b)));
    if (bodies.length === 2) { r.statusCode = 400; return r.end('unsupported'); }
    r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify({ choices: [{ message: { content: bodies.length === 1 ? 'Oh, lovely dear!' : '{"reply":"Written down.","mood":"proud","actions":[]}' } }] }));
  });
  const g = await up(gate), c = cfg({ openrouterBase: g }), st = new Store(c.dataDir, 'UTC');
  st.say('you', 'hello'); st.say('auntie', 'Hello dear', { mood: 'cheerful' });
  try {
    assert.equal((await think(c, st, 'I will run')).reply, 'Written down.');
    assert.equal(bodies.length, 3); assert.equal(bodies[0].response_format.type, 'json_schema');
    assert.equal(JSON.parse(bodies[0].messages[2].content).reply, 'Hello dear');
  } finally { gate.close(); _reset(); }
});
