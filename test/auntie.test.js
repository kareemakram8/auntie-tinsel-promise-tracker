import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { Store, validDay, dayIn, upgrade } from '../lib/store.js';
import { spawn } from 'node:child_process';
import { parse, nag, think, hear, toast, honest, plainToast, context, readBack, plainly, freshen } from '../lib/auntie.js';
import { sweater, ugliness } from '../lib/sweater.js';
import { _reset } from '../lib/gateway.js';
import { createServer } from '../server.js';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-'));
const cfg = o => ({ dataDir: dir(), secret: 's', passcode: 'cocoa', timezone: 'Africa/Cairo', model: 'm', voice: 'v', dailyLimit: 50, demo: true, mock: false, ...o });
const up = s => new Promise(r => s.listen(0, () => r(`http://localhost:${s.address().port}`)));

test('promises: add, postpone, break, and refuse nonsense', () => {
  const st = new Store(dir(), 'UTC'), t = st.today();
  st.apply([{ type: 'add_promise', text: 'call mum', due: '2020-01-01' }, { type: 'add_promise', text: 'Call Mum' }, { type: 'resolve', id: 'nope', outcome: 'kept' }, null, { type: 'drop_table' }]);
  let s = st.read(); assert.equal(s.promises.length, 1); assert.equal(s.promises[0].due, t); assert.deepEqual(s.rows.map(r => r.kind), ['pending']);
  const id = s.promises[0].id;
  st.apply([{ type: 'reschedule', id, due: '2020-01-01' }]); assert.equal(st.read().rows[0].kind, 'pending');
  st.apply([{ type: 'reschedule', id, due: '2099-01-01', excuse: 'rain' }]); assert.deepEqual(st.read().rows.map(r => r.kind), ['excuse']);
  st.apply([{ type: 'resolve', id, outcome: 'broken', excuse: 'more rain' }]); st.apply([{ type: 'resolve', id, outcome: 'kept' }]);
  s = st.read(); assert.deepEqual(s.rows.map(r => r.kind), ['broken']); assert.equal(s.rows[0].slips, 1); assert.equal(s.promises[0].excuses.length, 2);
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
    if (q.url.startsWith('/dg/v1/listen')) return j({ results: { channels: [{ alternatives: [{ transcript: seen.length <= 2 && q.url.includes('nova-2') ? "I'll tall my mother" : "I'll call my brother today", confidence: seen.length <= 2 ? 0.5 : 0.99, words: [{ confidence: 0.95 }] }] }] } });
    if (q.url.startsWith('/dg/v1/speak')) { r.setHeader('content-type', 'audio/mpeg'); return r.end('mp3!'); }
    if (q.url === '/or/v1/chat/completions') return j({ choices: [{ message: { content: '{"reply":"Lovely.","mood":"cheerful","actions":[{"type":"add_promise","text":"call my brother"}]}' } }] });
    r.statusCode = 404; r.end('no');
  });
  const g = await up(gate), srv = createServer(cfg({ deepgramBase: g + '/dg', openrouterBase: g + '/or' })), u = await up(srv);
  try {
    const h = { 'x-auntie': '1' };
    assert.deepEqual(await (await fetch(u + '/api/state')).json(), { locked: true }); for (const x of ['export', 'sweater.svg', 'speech/00000000', 'voice-sample/aura-2-athena-en']) assert.equal((await fetch(u + '/api/' + x)).status, 401);
    assert.equal((await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"x"}' })).status, 401);
    assert.equal((await fetch(u + '/api/login', { method: 'POST', body: '{"passcode":"cocoa"}' })).status, 403);
    const cookie = (await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"cocoa"}' })).headers.get('set-cookie').split(';')[0];
    const voice = () => fetch(u + '/api/voice', { method: 'POST', headers: { ...h, cookie, 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(500) });
    assert.equal((await (await voice()).json()).unsure, true); assert.equal((await (await fetch(u + '/api/state', { headers: { cookie } })).json()).promises.length, 0);
    assert.ok(seen.some(x => new URL('http://x' + x.url).searchParams.getAll('keyterm').includes('call my brother'))); assert.ok(seen.some(x => /nova-2/.test(x.url)));
    const res = await fetch(u + '/api/voice', { method: 'POST', headers: { ...h, cookie, 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(500) });
    const out = await res.json(); assert.equal(res.status, 200, JSON.stringify(out));
    assert.equal(out.state.promises[0].text, 'call my brother');
    assert.equal(await (await fetch(u + '/api/speech/' + out.message.id, { headers: { cookie } })).text(), 'mp3!');
    const undo = () => fetch(u + '/api/undo', { method: 'POST', headers: { ...h, cookie } });
    const undone = await (await undo()).json(); assert.equal(undone.state.promises.length, 0); assert.equal(undone.state.messages.length, 1); // only her first "Did you say...?" assert.equal((await undo()).status, 409);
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

// ---- helpers for the tests below
const brain = async (answers) => { // a fake OpenRouter that gives these answers in order
  const seen = []; const srv = http.createServer(async (q, r) => {
    const b = []; for await (const c of q) b.push(c); seen.push(JSON.parse(Buffer.concat(b)));
    const a = answers[Math.min(seen.length - 1, answers.length - 1)];
    if (a === 500) { r.statusCode = 500; return r.end('down'); }
    r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(a) } }] }));
  });
  _reset(); return { base: await up(srv), seen, close: () => { srv.close(); _reset(); } };
};
const say = (reply, actions = [], more = {}) => ({ reply, mood: 'cheerful', unclear: false, actions, ...more });
const day = (st, n) => new Date(Date.parse(st.today()) + n * 864e5).toISOString().slice(0, 10);

test('old data: upgraded once, backed up, nothing lost, no duplicate rows', () => {
  const d = dir(), f = path.join(d, 'memory.json');
  const P = (id, text, status, o = {}) => ({ id, text, status, due: '2026-12-30', made: '2026-12-28', excuses: [], nagged: '', ...o });
  const R = (id, kind, text) => ({ id, kind, text, note: 'n', day: '2026-12-29', seed: 7 });
  const old = { version: 1, dayOffset: 0, facts: ['likes cocoa'], messages: [{ id: 'm', role: 'you', text: 'hi' }], usage: { day: '', count: 0 },
    promises: [P('p1', 'run', 'kept', { closed: '2026-12-29' }), P('p2', 'read', 'open', { excuses: [{ day: '2026-12-29', text: 'tired' }] }), P('p3', 'cook', 'open')],
    rows: [R('r0', 'excuse', 'run'), R('r1', 'kept', 'run'), R('r2', 'excuse', 'read')] };
  const raw = JSON.stringify(old); fs.writeFileSync(f, raw);
  const st = new Store(d, 'UTC'), a = st.read(); assert.deepEqual(a, st.read()); assert.equal(fs.readFileSync(f, 'utf8'), raw);
  st.update(() => {}); const b = st.read();
  assert.deepEqual(b.rows, a.rows); assert.deepEqual(b.facts, old.facts); assert.equal(b.messages.length, 1);
  assert.deepEqual(b.rows.map(r => [r.kind, r.promise]), [['excuse', undefined], ['kept', 'p1'], ['excuse', 'p2'], ['pending', 'p3']]);
  assert.equal(fs.readFileSync(st.backup(1), 'utf8'), raw); assert.deepEqual(upgrade(b), b);
  st.apply([{ type: 'resolve', id: 'p2', outcome: 'kept' }]); assert.equal(st.read().rows.length, 4);
  st.reset(); assert.deepEqual(fs.readdirSync(d), []);
});
test('correct, forget and near-duplicate promises', () => {
  const st = new Store(dir(), 'UTC');
  st.apply([{ type: 'add_promise', text: 'call my sister', due: day(st, 1) }]); const id = st.read().promises[0].id;
  assert.equal(st.apply([{ type: 'add_promise', text: 'Call my sister!' }])[0].type, 'already');
  st.apply([{ type: 'correct', id, text: 'call my brother' }]); let s = st.read();
  assert.equal(s.promises[0].text, 'call my brother'); assert.equal(s.rows[0].text, 'call my brother'); assert.equal(s.rows.length, 1); assert.equal(s.promises[0].slips, 0);
  st.apply([{ type: 'forget', id }]); s = st.read(); assert.equal(s.promises.length + s.rows.length, 0);
});
test('odd speech creates nothing, even if the model tries', async () => {
  const b = await brain([say('Pull back what, dear?', [{ type: 'add_promise', text: 'pull back' }], { unclear: true })]);
  const c = cfg({ openrouterBase: b.base }), st = new Store(c.dataDir, 'UTC');
  try { const out = await hear(c, st, 'I will pull back tomorrow', {}); assert.equal(out.unclear, true); assert.equal(st.read().promises.length, 0); assert.match(b.seen[0].messages.at(-1).content, /^\[spoken\]/); } finally { b.close(); }
});
test('she cannot claim an action that was refused', async () => {
  const b = await brain([say("All done, it's in the book!", [{ type: 'resolve', id: 'ghost', outcome: 'kept' }])]);
  const c = cfg({ openrouterBase: b.base }), st = new Store(c.dataDir, 'UTC');
  try { const out = await hear(c, st, 'I did it'); assert.match(out.message.text, /haven't written anything down/); assert.equal(out.changes.length, 0); } finally { b.close(); }
});
test('old excuses and recent lines reach her, and rows keep her comment', async () => {
  const c = cfg({ mock: true }), st = new Store(c.dataDir, 'UTC');
  await hear(c, st, "I'll go for a run"); const first = st.read().rows[0].comment; assert.ok(first);
  await hear(c, st, 'I forgot, the cat was asleep on my shoes'); const text = context(st);
  assert.match(text, /cat was asleep on my shoes/); assert.ok(text.split('RECENT LINES')[1].includes('neon yarn')); assert.notEqual(st.read().rows[0].comment, first);
});
test('check-ins: two at once make one call, a failure can be retried', async () => {
  const b = await brain([say('Did you run?')]); const c = cfg({ openrouterBase: b.base }), st = new Store(c.dataDir, 'UTC');
  st.apply([{ type: 'add_promise', text: 'run' }, { type: 'add_promise', text: 'later thing', due: day(st, 2) }]);
  try { const got = await Promise.all([nag(c, st), nag(c, new Store(c.dataDir, 'UTC'))]); assert.equal(got.filter(Boolean).length, 1); assert.equal(b.seen.length, 1); assert.ok(!/later thing/.test(b.seen[0].messages.at(-1).content)); } finally { b.close(); }
  const x = await brain([500]); const st2 = new Store(dir(), 'UTC'); st2.apply([{ type: 'add_promise', text: 'run' }]);
  try { await assert.rejects(nag(cfg({ openrouterBase: x.base }), st2)); assert.equal(st2.dueForNag().length, 1); assert.equal(st2.read().messages.length, 0); } finally { x.close(); }
});
test('days follow the chosen time zone', () => {
  const late = new Date('2026-12-31T22:30:00Z');
  assert.equal(dayIn('Africa/Cairo', late), '2027-01-01'); assert.equal(dayIn('UTC', late), '2026-12-31'); assert.equal(dayIn('America/Los_Angeles', late), '2026-12-31');
});
test('toast: counted by code, false numbers rejected', async () => {
  const c0 = cfg({}), st = new Store(c0.dataDir, 'UTC');
  assert.equal(await toast(c0, st, 0), null);
  st.apply(['run', 'read', 'cook'].map(text => ({ type: 'add_promise', text }))); const [x, y, z] = st.read().promises.map(p => p.id);
  st.apply([{ type: 'resolve', id: x, outcome: 'kept' }, { type: 'reschedule', id: y, due: day(st, 1), excuse: 'fell asleep' }, { type: 'resolve', id: z, outcome: 'broken', excuse: 'the oven looked at me funny' }]);
  const w = st.week(); assert.deepEqual([w.kept, w.broken, w.postponed, w.waiting], [['run'], ['cook'], ['read'], ['read']]); assert.equal(w.excuses.length, 2);
  assert.ok(honest(plainToast(w, 47), w, 47)); assert.ok(!honest('You kept nine promises', w, 47)); assert.ok(!honest('A sweater 80 percent ugly', w, 47));
  const b = await brain([{ reply: 'You broke seven promises!' }]);
  try { const t = await toast({ ...c0, openrouterBase: b.base }, st, 47); assert.equal(b.seen.length, 3); assert.equal(t.message.text, plainToast(w, 47)); assert.deepEqual([t.stats.kept, t.stats.broken, t.stats.postponed], [1, 1, 1]); } finally { b.close(); }
  st.update(s => { s.dayOffset = 8; }); assert.equal(st.week().kept.length, 0);
});
test('separate processes do not lose each other\'s changes', async () => {
  const d = dir(), url = new URL('../lib/store.js', import.meta.url).href;
  const code = `import(${JSON.stringify(url)}).then(({Store})=>{const s=new Store(${JSON.stringify(d)},'UTC');for(let i=0;i<40;i++)s.update(x=>{x.dayOffset++})})`;
  const ends = await Promise.all([1, 2, 3].map(() => new Promise(r => spawn(process.execPath, ['-e', code]).on('exit', r))));
  assert.deepEqual(ends, [0, 0, 0]); assert.equal(new Store(d, 'UTC').read().dayOffset, 120);
});
test('undo refuses to wipe a newer voicemail; memory survives a crash', async () => {
  const d = dir(), port = 20000 + Math.floor(Math.random() * 20000), u = `http://localhost:${port}`, h = { 'x-auntie': '1' };
  const boot = async () => { const p = spawn(process.execPath, ['server.js'], { env: { ...process.env, MOCK: '1', PASSCODE: 'cocoa', DATA_DIR: d, PORT: String(port) }, stdio: 'ignore' }); for (let i = 0; i < 60; i++) { try { if ((await fetch(u + '/healthz')).ok) return p; } catch {} await new Promise(r => setTimeout(r, 50)); } throw new Error('no start'); };
  let p = await boot();
  try {
    const cookie = (await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"cocoa"}' })).headers.get('set-cookie').split(';')[0], H = { ...h, cookie };
    const post = (x, body = '{}') => fetch(u + '/api/' + x, { method: 'POST', headers: H, body });
    await post('say', '{"text":"I\'ll call my brother"}'); new Store(d, 'UTC').say('auntie', 'Yoo-hoo!', { voicemail: true, unread: true });
    assert.equal((await post('undo')).status, 409);
    const gone = new Promise(r => p.on('exit', r)); p.kill('SIGKILL'); await gone; p = await boot();
    const s = await (await fetch(u + '/api/state', { headers: { cookie } })).json();
    assert.equal(s.promises[0].text, 'call my brother'); assert.equal(s.rows[0].kind, 'pending'); assert.ok(s.messages.some(m => m.voicemail));
    const dump = await (await fetch(u + '/api/export', { headers: { cookie } })).json(); assert.equal(dump.promises.length, 1); assert.ok(!JSON.stringify(dump).includes('cocoa'));
    assert.equal((await post('toast')).status, 409); await post('reset'); assert.equal(new Store(d, 'UTC').read().promises.length, 0);
  } finally { p.kill('SIGKILL'); }
});
test('voice check script grades what gets written down', async () => {
  const { run, distort } = await import('../voice-check.js'); _reset(); let n = 0;
  const gate = http.createServer(async (q, r) => { const b = []; for await (const c of q) b.push(c); const raw = Buffer.concat(b);
    if (q.url.includes('/speak')) { r.setHeader('content-type', 'audio/l16'); return r.end(Buffer.alloc(3200, 9)); }
    r.setHeader('content-type', 'application/json');
    if (q.url.includes('/listen')) { assert.equal(raw.toString('latin1', 0, 4), 'RIFF'); return r.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: 'hello there', confidence: 0.99 }] }] } })); }
    const a = [say('Pull what?', [], { unclear: true }), say('Nice.'), say('Ok.', [{ type: 'add_promise', text: 'call my brother' }])][n++ % 3];
    r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(a) } }] })); });
  const g = await up(gate), lines = [];
  try { const o = await run(cfg({ deepgramBase: g, openrouterBase: g }), l => lines.push(l)); assert.equal(o.right + o.asked + o.nothing + o.WRONG, 40, lines.join('\n')); assert.ok(o.right && o.asked && o.nothing && o.WRONG); assert.equal(distort(new Int16Array(100), 2, 0).length, 50); } finally { gate.close(); _reset(); }
});
const live = async (o, fn) => { const c = cfg(o), srv = createServer(c), u = await up(srv), h = { 'x-auntie': '1' };
  try { h.cookie = (await fetch(u + '/api/login', { method: 'POST', headers: h, body: '{"passcode":"cocoa"}' })).headers.get('set-cookie').split(';')[0];
    await fn({ c, u, h, post: async (x, b = {}) => { const r = await fetch(u + '/api/' + x, { method: 'POST', headers: h, body: JSON.stringify(b) }); return { status: r.status, ...await r.json() }; } }); } finally { srv.close(); } };

test('sooner is a correction, later is a postponement', () => {
  const st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'run', due: day(st, 1), picture: 'shoe' }]); const id = st.read().promises[0].id;
  assert.equal(st.apply([{ type: 'reschedule', id, due: day(st, 5) }])[0].type, 'postponed');
  assert.equal(st.apply([{ type: 'reschedule', id, due: day(st, 2) }])[0].type, 'corrected');
  const p = st.read().promises[0]; assert.equal(p.slips, 1); assert.equal(p.due, day(st, 2)); assert.equal(st.read().rows[0].picture, 'shoe');
  st.apply([{ type: 'add_promise', text: 'hop', picture: '<svg>' }]); assert.equal(st.read().rows[1].picture, '');
});
test('two voicemails: hearing one keeps the other', () => live({ mock: true }, async ({ c, post }) => {
  const st = new Store(c.dataDir, c.timezone), a = st.say('auntie', 'one', { voicemail: true, unread: true }); st.say('auntie', 'two', { voicemail: true, unread: true });
  assert.deepEqual((await post('read', { id: a.id })).messages.filter(m => m.unread).map(m => m.text), ['two']);
}));
test('"yes" accepts her guess, "no" drops it, and a late yes does nothing', () => live({ mock: true }, async ({ post }) => {
  let r = await post('say', { text: 'I will pull back tomorrow' }); assert.equal(r.unsure, true); assert.match(r.heard, /call my brother/); assert.equal(r.state.promises.length, 0);
  r = await post('say', { text: 'No.' }); assert.equal(r.state.promises.length, 0); assert.match(r.message.text, /Say it again/);
  r = await post('say', { text: 'yes' }); assert.equal(r.state.promises.length, 0);
  await post('say', { text: 'I will pull back tomorrow' }); r = await post('say', { text: "Yes, that's right!" }); assert.match(r.state.promises[0].text, /call my brother/); assert.equal(r.state.rows.length, 1);
}));
test('voices: only listed ones, kept after starting over', () => live({ mock: true }, async ({ u, h, post }) => {
  assert.equal((await post('set-voice', { voice: 'evil' })).status, 400); const v = (await post('set-voice', { voice: 'aura-2-pandora-en' })); assert.equal(v.voice, 'aura-2-pandora-en');
  assert.equal((await post('reset')).voice, 'aura-2-pandora-en'); assert.equal((await fetch(u + '/api/voice-sample/nope', { headers: h })).status, 404);
}));
test('page and server always match, and say which version they are', () => live({ mock: true }, async ({ u, post }) => {
  const f = new URL('../public/app.js', import.meta.url), was = fs.readFileSync(f); const build = (await (await fetch(u + '/healthz')).text()).split(' ')[1];
  try { fs.writeFileSync(f, 'changed on disk'); assert.equal(await (await fetch(u + '/app.js')).text(), was.toString()); } finally { fs.writeFileSync(f, was); }
  assert.match(build, /^[0-9a-f]{10}$/); assert.equal((await post('read')).build, build);
}));
test('patterns come only from records', () => {
  const st = new Store(dir(), 'UTC'); assert.deepEqual(st.patterns(), []);
  for (let i = 0; i < 2; i++) { st.apply([{ type: 'add_promise', text: 'run' }]); st.apply([{ type: 'resolve', id: st.read().promises.at(-1).id, outcome: 'broken', excuse: 'Too windy' }]); }
  st.apply([{ type: 'add_promise', text: 'Run!' }]); st.claimNag(); st.update(s => { s.dayOffset++; }); assert.equal(st.claimNag()[0].times, 2);
  const t = st.patterns().join('\n'); assert.match(t, /Last 2 results in a row: broken/); assert.match(t, /0 kept, 2 broken/); assert.match(t, /Excuse used 2 times: "Too windy"/); assert.match(t, /asked about "Run!" 2 times/);
});
test('small words do not trigger a question, important ones do', async () => {
  const { listen } = await import('../lib/voice.js'); let words, second = 'tall my mother'; _reset();
  const gate = http.createServer(async (q, r) => { for await (const _ of q); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: q.url.includes('nova-2') ? second : 'call my brother', confidence: 0.93, words }] }] } })); });
  const c = cfg({ deepgramBase: await up(gate) }), W = (word, confidence) => ({ word, confidence });
  try { words = [W("i'll", 0.3), W('call', 0.95)]; assert.equal((await listen(c, Buffer.alloc(9), 'audio/wav')).unsure, false);
    words = [W('call', 0.4), W('brother', 0.9)]; assert.deepEqual((await listen(c, Buffer.alloc(9), 'audio/wav')).doubts, ['call']);
    second = "Call my brother."; let h = await listen(c, Buffer.alloc(9), 'audio/wav'); assert.equal(h.unsure, false); assert.equal(h.also, ''); // two listeners agree
    words = [W('call', 0.9)]; second = 'tall my mother'; h = await listen(c, Buffer.alloc(9), 'audio/wav', ['call my brother']); assert.equal(h.also, ''); // a promise she knows
    second = "I didn't call my mother"; h = await listen(c, Buffer.alloc(9), 'audio/wav', ['call my brother']); assert.equal(h.also, second); } finally { gate.close(); _reset(); }
});
test('agent check script runs every scenario', async () => {
  const { run } = await import('../agent-check.js'), b = await brain([say('Hello dear')]); const lines = [];
  try { const r = await run(cfg({ openrouterBase: b.base }), l => lines.push(l)); assert.equal(r.n, 37); assert.ok(r.passed < r.n); assert.ok(lines.every(l => !/is not a function|not defined/.test(l)), lines.join('\n')); } finally { b.close(); }
});
test('a promise heard by voice is always said back', async () => {
  const b = await brain([say('Lovely, dear.', [{ type: 'add_promise', text: 'call my mother', due: '' }])]), c = cfg({ openrouterBase: b.base });
  try { const st = new Store(c.dataDir, 'UTC'); assert.match((await hear(c, st, 'I will call my mother', {})).message.text, /written down: call my mother, today\./); assert.match(st.read().rows[0].comment, /call my mother/);
    assert.equal((await hear(c, new Store(dir(), 'UTC'), 'typed')).message.text, 'Lovely, dear.'); } finally { b.close(); }
  const add = [{ type: 'added', text: 'call my mother', due: '2027-01-02' }];
  assert.equal(readBack(add, 'You will call your mother? Good.', '2026-12-29'), ''); assert.match(readBack(add, 'Good.', '2026-12-29'), /Saturday, January 2/);
});
test('toast: swapped counts and made-up quotes are rejected', () => {
  const w = { from: '2026-12-23', to: '2026-12-29', kept: ['run'], broken: ['read', 'cook'], postponed: [], waiting: [], excuses: [{ promise: 'cook', excuse: 'the oven looked at me funny' }] };
  assert.ok(honest('One kept, two broken. "The oven looked at me funny," you said, you "rascal".', w, 67));
  assert.ok(!honest('Two kept, one broken.', w, 67)); assert.ok(!honest('You broke one and kept two.', w, 67)); assert.ok(!honest('You told me "the dog ate it".', w, 67)); assert.ok(honest(plainToast(w, 67), w, 67));
});
test('strangers guessing cannot lock out you or your known browser', async () => {
  const srv = createServer(cfg({ mock: true })), u = await up(srv);
  const tryIt = (passcode, ip, cookie = '') => fetch(u + '/api/login', { method: 'POST', headers: { 'x-auntie': '1', 'fly-client-ip': ip, cookie }, body: JSON.stringify({ passcode }) });
  try { const mine = (await tryIt('cocoa', '1.1.1.1')).headers.getSetCookie().find(c => c.startsWith('auntie_known')).split(';')[0];
    for (let i = 0; i < 20; i++) assert.equal((await tryIt('bad', '6.6.6.6')).status, 401);
    assert.equal((await tryIt('cocoa', '6.6.6.6')).status, 429); assert.equal((await tryIt('cocoa', '2.2.2.2')).status, 200);
    for (let i = 0; i < 280; i++) await tryIt('bad', 'x' + i); assert.equal((await tryIt('cocoa', '3.3.3.3')).status, 429); assert.equal((await tryIt('cocoa', '3.3.3.3', mine)).status, 200);
    for (let i = 0; i < 20; i++) await tryIt('bad', '4.4.4.4', mine); assert.equal((await tryIt('cocoa', '4.4.4.4', mine)).status, 429); } finally { srv.close(); }
});
test('a lost "didn\'t" and a disagreeing second listener never slip through', async () => {
  const { listen, lostNot } = await import('../lib/voice.js');
  // Every sentence below came back from the real Deepgram test.
  for (const t of ['I can go for a run. It was too windy.', 'I think, for a run, it was too windy.']) assert.ok(lostNot(t), t);
  for (const t of ["I didn't go for a run, it was too windy.", 'I will call my brother tomorrow.', 'I went for a run and it was lovely.']) assert.ok(!lostNot(t), t);
  _reset(); let first = 'I will go for a ride', second = "I didn't go for a run"; const asks = [];
  const gate = http.createServer(async (q, r) => { const b = []; for await (const c of q) b.push(c); r.setHeader('content-type', 'application/json');
    if (q.url.includes('/listen')) { const two = q.url.includes('nova-2'); if (two && second === null) { r.statusCode = 500; return r.end('{}'); } return r.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: two ? second : first, confidence: 0.99 }] }] } })); }
    asks.push(JSON.parse(Buffer.concat(b)).messages.at(-1).content); r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(say('Noted.', [{ type: 'add_promise', text: 'go for a run' }])) } }] })); });
  const g = await up(gate), c = cfg({ deepgramBase: g, openrouterBase: g }), st = new Store(c.dataDir, 'UTC'), ears = () => listen(c, Buffer.alloc(9), 'audio/wav');
  try { let h = await ears(); assert.equal(h.also, second); await hear(c, new Store(dir(), 'UTC'), h.text, h); assert.match(asks[0], /second listener heard: "I didn't go for a run"/);
    second = 'I will go for a ride!'; assert.equal((await ears()).also, ''); second = null; assert.equal((await ears()).text, first);
    first = 'I can go for a run. It was too windy.'; h = await ears(); const out = await hear(c, st, h.text, h); assert.equal(out.unclear, true); assert.equal(st.read().promises.length, 0); } finally { gate.close(); _reset(); }
});
test('a plain confession is never questioned', async () => {
  const P = [{ id: 'a', text: 'go for a run', status: 'open' }, { id: 'b', text: 'call my brother', status: 'open' }, { id: 'c', text: 'read', status: 'kept' }];
  assert.deepEqual(plainly("I didn't go for a run. It was too windy.", P), { id: 'a', outcome: 'broken', excuse: 'It was too windy.', text: 'go for a run' });
  assert.equal(plainly('I didn\u2019t call my brother because he was asleep', P).excuse, 'he was asleep'); assert.equal(plainly('I did it: call my brother.', P).outcome, 'kept');
  for (const t of ["I didn't go for a run yet", "I didn't go for a run, I'll go tomorrow", "I didn't say go for a run", "I didn't go for a run or call my brother", 'I went for a run', "I didn't read", "I didn't call my mother", "Did I say I didn't go for a run?"]) assert.equal(plainly(t, P), null, t);
  const ask = say('Did you go, or did the sofa win?'), dither = say('Did you mean you went?', [], { unclear: true });
  for (const [answers, reply] of [[[dither, say('Windy! I am speechless.')], /speechless/], [[ask, ask], /neon yarn/]]) {
    const b = await brain(answers), c = cfg({ openrouterBase: b.base }), st = new Store(c.dataDir, 'UTC'); st.apply([{ type: 'add_promise', text: 'go for a run' }]);
    try { const o = await hear(c, st, "I didn't go for a run. It was too windy.", {}); assert.match(o.message.text, reply); assert.equal(st.read().promises[0].status, 'broken'); assert.equal(st.read().rows[0].note, 'It was too windy.'); assert.ok(!o.unclear); } finally { b.close(); }
  }
  const b = await brain([ask]), c = cfg({ openrouterBase: b.base }), st = new Store(c.dataDir, 'UTC'); st.apply([{ type: 'add_promise', text: 'go for a run' }]);
  try { await hear(c, st, "I didn't go for a run.", { unsure: true }); assert.equal(st.read().promises[0].status, 'open'); } finally { b.close(); } // doubtful audio still waits for you
});
test('she drops a repeated opening, and says short promises back too', () => {
  const past = [{ role: 'auntie', text: 'Oh, darling, the wind!' }];
  assert.equal(freshen('Oh, darling, a kitchen promise at last, how grand.', past), 'A kitchen promise at last, how grand.');
  assert.equal(freshen('Darling! You really did call your brother.', past), 'You really did call your brother.');
  assert.equal(freshen('Oh, darling, a kitchen promise at last.', []), 'Oh, darling, a kitchen promise at last.'); assert.equal(freshen('Tomorrow, is it? We shall see about that.', past), 'Tomorrow, is it? We shall see about that.'); assert.equal(freshen('Oh, dear, no.', past), 'Oh, dear, no.');
  const c = text => [{ type: 'added', text, due: '2026-12-30' }];
  assert.match(readBack(c('go for a run'), 'How lovely.', '2026-12-29'), /go for a run, tomorrow/); assert.equal(readBack(c('clean the kitchen'), 'A kitchen promise!', '2026-12-29'), '');
});
test('she speaks in pieces, starting before the page asks', async () => {
  const { pieces } = await import('../lib/voice.js');
  assert.deepEqual(pieces('Well! You did it, and I am very proud. A row of phones for you, dear.'), ['Well! You did it, and I am very proud.', 'A row of phones for you, dear.']); assert.deepEqual(pieces('Well! You did it. Sit down.'), ['Well! You did it. Sit down.']); assert.deepEqual(pieces('No full stop'), ['No full stop']);
  const long = 'One fine sentence here. '.repeat(30).trim(); assert.equal(pieces(long).join(' '), long); assert.ok(pieces(long).every(p => p.length < 250)); assert.ok(pieces('He said "yes." Then he left the room.').join(' ').includes('"yes."'));
  _reset(); const spoken = [];
  const gate = http.createServer(async (q, r) => { const b = []; for await (const c of q) b.push(c); const j = JSON.parse(Buffer.concat(b));
    if (q.url.includes('/speak')) { spoken.push(j.text); r.setHeader('content-type', 'audio/mpeg'); return r.end(j.text); }
    r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(say('That is a very fine idea, my dear boy. I shall hold you to it.')) } }] })); });
  const g = await up(gate);
  try { await live({ deepgramBase: g, openrouterBase: g }, async ({ u, h, post }) => {
    const o = await post('say', { text: 'hello' }); for (let i = 0; i < 40 && spoken.length < 2; i++) await new Promise(k => setTimeout(k, 10)); assert.equal(spoken.length, 2);
    const a = await fetch(`${u}/api/speech/${o.message.id}/0`, { headers: h }); assert.equal(a.headers.get('x-parts'), '2'); assert.equal(await a.text(), 'That is a very fine idea, my dear boy.');
    assert.equal(await (await fetch(`${u}/api/speech/${o.message.id}/1`, { headers: h })).text(), 'I shall hold you to it.'); assert.equal((await fetch(`${u}/api/speech/${o.message.id}/2`, { headers: h })).status, 404); assert.equal(spoken.length, 2);
  }); } finally { gate.close(); _reset(); }
});
test('old rows can be fetched alone, only by you', () => live({ mock: true }, async ({ c, u, h }) => {
  const st = new Store(c.dataDir, c.timezone); st.apply([{ type: 'add_promise', text: '<b>run' }]); const id = st.read().rows[0].id;
  const r = await fetch(u + '/api/scrap/' + id, { headers: h }), j = await r.json(); assert.ok(j.band.startsWith('<path') && !(j.band + j.bits).includes('<b>'));
  assert.equal((await fetch(u + '/api/scrap/nope', { headers: h })).status, 404); assert.equal((await fetch(u + '/api/scrap/' + id)).status, 401);
}));
test('repeats and streaks are knitted in', async () => {
  const { sameExcuse } = await import('../lib/store.js');
  assert.ok(sameExcuse('It was too windy again.', 'too windy')); assert.ok(!sameExcuse('too windy', 'too tired')); assert.ok(!sameExcuse('windy', 'my brother was asleep on the windy sofa')); assert.ok(!sameExcuse('no excuse given', 'no excuse given'));
  const st = new Store(dir(), 'UTC'), go = (text, outcome, excuse) => { st.apply([{ type: 'add_promise', text }]); return st.apply([{ type: 'resolve', id: st.read().promises.at(-1).id, outcome, excuse }])[0]; };
  assert.equal(go('run', 'broken', 'too windy').again, 0); assert.equal(go('Run!', 'broken', '').again, 1); assert.equal(go('read', 'broken', 'It was too windy').again, 1); assert.equal(go('cook', 'broken', 'no eggs').again, 0);
  assert.deepEqual([go('a1', 'kept'), go('a2', 'kept'), go('a3', 'kept')].map(x => x.streak), [1, 2, 3]); go('b', 'broken', 'cat'); assert.equal(go('a4', 'kept').streak, 1);
  const rows = st.read().rows, svg = sweater(rows); assert.ok(rows[1].again && rows[6].streak === 3); assert.equal(svg.split('#ffcf3f').length > 3, true);
  assert.notEqual(sweater([rows[1]]), sweater([{ ...rows[1], again: false }]));
  // a promise broken after it was already postponed today with the same excuse is not a repeat of itself
  const s2 = new Store(dir(), 'UTC'); s2.apply([{ type: 'add_promise', text: 'swim' }]); const id = s2.read().promises[0].id; s2.apply([{ type: 'reschedule', id, due: day(s2, 1), excuse: 'cold' }]); assert.equal(s2.apply([{ type: 'resolve', id, outcome: 'broken', excuse: 'cold' }])[0].again, 0);
});
test('she is told the coming days, and has seven moods', async () => {
  const st = new Store(dir(), 'UTC'); assert.match(context(st), new RegExp(`tomorrow, \\w+ ${day(st, 1)}`)); assert.equal(parse('{"reply":"I knew it.","mood":"smug"}').mood, 'smug');
});
test('practice can never touch the real sweater', () => live({ mock: true, demo: false }, async ({ c, post }) => {
  const st = new Store(c.dataDir, c.timezone); await post('say', { text: "I'll call my mum" }); const was = JSON.stringify(st.read().promises), rows = JSON.stringify(st.read().rows);
  assert.equal((await post('skip-day')).status, 409); let s = await post('practice', { on: true }); assert.equal(s.practice, true); assert.equal(s.promises.length, 0);
  await post('say', { text: "I'll go for a run" }); s = await post('skip-day'); assert.equal(s.skipped, 1); assert.ok((await post('nag')).message.voicemail); await post('undo'); await post('reset');
  assert.equal(JSON.stringify(st.read().promises), was); assert.equal(JSON.stringify(st.read().rows), rows); assert.equal(st.read().dayOffset, 0); assert.ok(st.read().usage.count >= 2); // spending is shared
  s = await post('practice', { on: false }); assert.equal(s.practice, false); assert.equal(s.promises.length, 1); assert.equal((await post('undo')).status, 409);
  st.update(m => { m.dayOffset = 3; }); assert.equal((await post('practice', { on: false })).ahead, 3); assert.equal((await post('today')).ahead, 0); assert.equal(st.read().promises.length, 1);
}));
test('the made-up week is public, private data is not', () => live({ mock: true }, async ({ u, post }) => {
  await post('say', { text: "I'll call my secret friend" }); const r = await fetch(u + '/story.json'); assert.equal(r.status, 200); const t = await r.json();
  assert.ok(!JSON.stringify(t).includes('secret')); assert.deepEqual(t.steps.at(-1).state.rows.map(x => [x.kind, Boolean(x.again)]), [['kept', false], ['broken', false], ['broken', true]]); assert.equal(t.steps.at(-1).state.ugliness, 67);
  const wd = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }); for (const s of t.steps.slice(1)) assert.ok(s.label.startsWith(wd(s.state.today)), `${s.label} ${s.state.today}`);
  assert.equal((await fetch(u + '/api/speech/story-0/0')).status, 204); assert.equal((await fetch(u + '/api/speech/story-9/0')).status, 404); assert.equal((await fetch(u + '/api/speech/story-0/9')).status, 404); assert.equal((await fetch(u + '/api/hearing')).status, 401);
}));
test('story lines are recorded once and kept', async () => {
  let n = 0; _reset(); const gate = http.createServer(async (q, r) => { for await (const _ of q); n++; r.setHeader('content-type', 'audio/mpeg'); r.end('mp3'); }); const g = await up(gate), d = dir();
  try { for (let i = 0; i < 2; i++) { const srv = createServer(cfg({ dataDir: d, deepgramBase: g })), u = await up(srv); try { for (let k = 0; k < 3; k++) assert.equal(await (await fetch(u + '/api/speech/story-1/0')).text(), 'mp3'); } finally { srv.close(); } } assert.equal(n, 1); } finally { gate.close(); _reset(); }
});
test('the same promise in other words is the same promise', async () => {
  const { samePromise } = await import('../lib/store.js');
  for (const [a, b] of [['go for a run', 'do a run'], ['Run!', 'go for a run today'], ['call my brother', 'call brother']]) assert.ok(samePromise(a, b), `${a} = ${b}`);
  for (const [a, b] of [['read', 'read the report'], ['call my brother', 'call my mother'], ['go to the gym', 'go to the shop'], ['run', 'call']]) assert.ok(!samePromise(a, b), `${a} / ${b}`);
  const st = new Store(dir(), 'UTC'); for (const e of ['it was raining', 'too tired']) { st.apply([{ type: 'add_promise', text: 'go for a run' }]); st.apply([{ type: 'resolve', id: st.read().promises.at(-1).id, outcome: 'broken', excuse: e }]); }
  st.apply([{ type: 'add_promise', text: 'do a run' }]); assert.match(st.patterns().join('\n'), /Every excuse so far for "do a run", oldest first: "it was raining", "too tired"/);
});
test('a certain outcome changes the sweater before the model is even asked', async () => {
  const b = await brain([say('Windy out there, I hear.')]);
  try { await live({ openrouterBase: b.base }, async ({ c, post }) => {
    const st = new Store(c.dataDir, c.timezone); st.apply(['run', 'read', 'cook', 'sing'].map(text => ({ type: 'add_promise', text }))); const id = t => st.read().promises.find(p => p.text === t).id;
    let r = await post('say', { text: 'I did it: run.', act: { id: id('run'), outcome: 'kept' } }); assert.equal(b.seen.length, 0); assert.equal(r.changes[0].type, 'kept'); assert.ok(r.react && !r.message); assert.match(r.quick.id, /^quick-kept-\d$/);
    let x = await post('react', { id: r.react }); assert.equal(b.seen.length, 1); assert.match(x.message.text, /Windy/); assert.ok(b.seen[0].messages.at(-1).content.includes(`You have just said "${r.quick.text}"`)); assert.match(st.read().rows[0].comment, /Windy/); assert.equal((await post('react', { id: r.react })).message, null);
    r = await post('undo'); assert.equal(r.state.promises[0].status, 'open'); assert.equal(r.state.messages.length, 0);            // takes back the outcome and the remark
    r = await post('say', { text: "I didn't read because the lamp hummed", act: { id: id('read'), outcome: 'broken', excuse: 'the lamp hummed' } }); assert.equal(st.read().rows[1].note, 'the lamp hummed');
    await post('undo'); assert.equal((await post('react', { id: r.react })).message, null); assert.equal(st.read().messages.length, 0);          // undone before she spoke
    r = await post('say', { text: "I'll cook on Friday instead", act: { id: id('cook'), outcome: 'later', due: day(st, 2) } }); assert.equal(r.changes[0].type, 'postponed'); assert.equal(st.read().rows.length, 4);
    const n = b.seen.length; r = await post('say', { text: "I didn't sing. The choir was loud." }); assert.equal(b.seen.length, n); assert.equal(r.changes[0].type, 'broken');  // plain words are certain too
    r = await post('say', { text: 'hello', act: { id: 'ghost', outcome: 'kept' } }); assert.match(r.message.text, /no longer on my list/); assert.equal(b.seen.length, n);
  }); } finally { b.close(); }
});
test('sad news never meets a joke or a shortcut', async () => {
  const { tender, QUICK } = await import('../lib/auntie.js');
  for (const x of ["I didn't go to work because my dad died", "I didn't run, I'm in hospital", 'I had awful news', "I didn't cook, I was crying all day"]) assert.ok(tender(x), x);
  for (const x of ["I didn't go for a run, it was too windy", 'I did it: call my brother.', "I'll read tomorrow, I fell asleep"]) assert.ok(!tender(x), x);
  const b = await brain([say('I am so sorry, my love.', [], {})]);
  try { await live({ openrouterBase: b.base }, async ({ c, post }) => { const st = new Store(c.dataDir, c.timezone); st.apply([{ type: 'add_promise', text: 'go to work' }]); const id = st.read().promises[0].id;
    const r = await post('say', { text: "I didn't go to work because my dad died", act: { id, outcome: 'broken', excuse: 'my dad died' } }); assert.ok(!r.quick && !r.react); assert.match(r.message.text, /so sorry/); assert.equal(st.read().promises[0].status, 'open'); }); } finally { b.close(); }
});
test('gasps are recorded ahead, once per voice', async () => {
  const { QUICK } = await import('../lib/auntie.js'); const all = Object.values(QUICK).flat().length, spoken = []; _reset();
  const gate = http.createServer(async (q, r) => { const b = []; for await (const x of q) b.push(x); spoken.push(JSON.parse(Buffer.concat(b)).text); r.setHeader('content-type', 'audio/mpeg'); r.end('mp3'); }); const g = await up(gate), d = dir();
  try { for (let i = 0; i < 2; i++) await live({ dataDir: d, deepgramBase: g }, async ({ u, h }) => { await fetch(u + '/api/state', { headers: h }); for (let k = 0; k < 80 && spoken.length < all; k++) await new Promise(x => setTimeout(x, 10)); await new Promise(x => setTimeout(x, 40)); assert.equal(spoken.length, all); assert.equal(await (await fetch(u + '/api/speech/quick-kept-0/0', { headers: h })).text(), 'mp3'); assert.equal((await fetch(u + '/api/speech/quick-kept-9/0', { headers: h })).status, 404); assert.equal((await fetch(u + '/api/speech/quick-kept-0/0')).status, 401); assert.equal(spoken.length, all); }); } finally { gate.close(); _reset(); }
});

// ---- Five rows, one promise each
const FIVE = ['call my brother', 'go for a run', 'read a book', 'go to the gym', 'study maths'];
const five = (st = new Store(dir(), 'UTC'), list = FIVE) => { list.forEach(text => st.apply([{ type: 'add_promise', text, due: day(st, 1) }], `I'll ${text} tomorrow`)); return st; };
const places = st => st.read().rows.map(r => [r.text, r.sweater, r.slot]);
const rowFor = (st, text) => { const s = st.read(); return s.rows.find(r => r.promise === s.promises.find(p => p.text === text).id); };
const end = (st, text, outcome, excuse = '') => st.apply([{ type: 'resolve', id: st.read().promises.find(p => p.text === text).id, outcome, excuse }]);
const others = (st, text) => JSON.stringify(st.read().rows.filter(r => r.text !== text));

test('row 1: five promises make five separate rows, in order', () => {
  const s = five().read(); assert.deepEqual(s.rows.map(r => [r.text, r.sweater, r.slot]), FIVE.map((t, i) => [t, 0, i]));
  assert.equal(new Set(s.rows.map(r => r.id)).size, 5); assert.deepEqual(s.rows.map(r => r.promise), s.promises.map(p => p.id));
  assert.equal((sweater(s.rows).match(/data-open=/g) || []).length, 5);
});
test('row 2: adding a promise leaves every earlier row exactly as it was', () => {
  const st = new Store(dir(), 'UTC'); let was = [];
  for (const t of FIVE) { five(st, [t]); const now = st.read().rows; assert.deepEqual(now.slice(0, -1), was); was = now; }
});
test('row 3: a new promise is never saved over the last one, whatever the model calls it', async () => {
  const words = "I'll read a book tomorrow.";
  for (const [type, id] of [['correct', 1], ['reschedule', 1], ['add_promise', 0]]) {
    const st = five(undefined, FIVE.slice(0, 1)), p = st.read().promises[0], was = st.read().rows[0];
    const b = await brain([say('Written down.', [{ type, id: id ? p.id : '', text: 'read a book', due: day(st, 1), picture: 'book', outcome: '', excuse: '' }])]);
    try { await hear(cfg({ openrouterBase: b.base }), st, words); } finally { b.close(); }
    assert.deepEqual(st.read().rows[0], was, type); assert.deepEqual(st.read().promises.map(x => x.text), ['call my brother', 'read a book'], type);
  }
});
test('row 3b: real corrections and postponements still work', () => {
  const st = five(), id = i => st.read().promises[i].id;
  st.apply([{ type: 'correct', id: id(0), text: 'call my mother' }], 'You wrote down "call my brother, tomorrow" wrong. I said call my mother'); assert.equal(st.read().rows[0].text, 'call my mother');
  st.apply([{ type: 'correct', id: id(0), text: 'call my cousin' }], 'No, my cousin'); assert.equal(st.read().rows[0].text, 'call my cousin');
  assert.equal(st.apply([{ type: 'reschedule', id: id(1), due: day(st, 4), text: 'go for a run' }], "I'll run on Friday instead")[0].type, 'postponed');
  assert.equal(st.apply([{ type: 'reschedule', id: id(2), due: day(st, 4), text: '' }], 'Push it to Friday')[0].type, 'postponed');
  assert.equal(st.read().rows.length, 5);
  st.apply([{ type: 'correct', id: id(4), text: 'water the plants' }], "Actually I'll also water the plants"); assert.equal(st.read().rows.length, 6); assert.equal(st.read().rows[4].text, 'study maths');
});
test('row 4: updating the first or the last changes only that row', () => {
  for (const t of [FIVE[0], FIVE[4]]) { const st = five(), was = others(st, t), place = places(st); end(st, t, 'kept'); assert.equal(others(st, t), was); assert.equal(rowFor(st, t).kind, 'kept'); assert.deepEqual(places(st), place); }
});
test('row 5: finishing in any order keeps every row in its place, with no duplicates', () => {
  const st = five(), place = places(st);
  for (const t of [2, 4, 0, 3, 1].map(i => FIVE[i])) { const was = others(st, t); end(st, t, 'kept'); end(st, t, 'broken'); assert.equal(others(st, t), was); }
  assert.deepEqual(places(st), place); assert.deepEqual(st.read().rows.map(r => r.kind), Array(5).fill('kept'));
});
test('row 6: breaking one and postponing another keeps each story with its own row', () => {
  const st = five(); end(st, 'go for a run', 'broken', 'too windy'); const later = () => st.apply([{ type: 'reschedule', id: st.read().promises[2].id, due: day(st, 3 + st.read().promises[2].slips), excuse: 'fell asleep' }]);
  later(); later();
  assert.deepEqual(st.read().rows.map(r => [r.kind, r.note]), [['pending', ''], ['broken', 'too windy'], ['excuse', 'fell asleep'], ['pending', ''], ['pending', '']]);
});
test('row 7: everything is still there after a restart', () => { const st = five(); end(st, 'go for a run', 'broken', 'rain'); assert.deepEqual(new Store(st.file.replace(/[^/]+$/, ''), 'UTC').read(), st.read()); });
test('row 8: a sixth promise starts a new sweater and the full one is kept', () => live({ mock: true }, async ({ c, u, h, post }) => {
  const st = new Store(c.dataDir, c.timezone); five(st); const was = st.read().rows, full = await (await fetch(u + '/api/sweater.svg', { headers: h })).text();
  const [added] = st.apply([{ type: 'add_promise', text: 'wrap the gifts' }]); assert.deepEqual([added.sweater, added.slot], [1, 0]);
  assert.deepEqual(st.read().rows.slice(0, 5), was); const s = await (await fetch(u + '/api/state', { headers: h })).json();
  assert.deepEqual(s.sweaters.map(w => [w.n, w.counts.pending]), [[0, 5], [1, 1]]); assert.equal(s.promises.length, 6);
  assert.equal(await (await fetch(u + '/api/sweater.svg?n=0', { headers: h })).text(), full);
  const next = await (await fetch(u + '/api/sweater.svg', { headers: h })).text(); assert.match(next, /1 waiting, 4 empty/);
  await post('say', { text: 'I called', act: { id: s.promises[0].id, outcome: 'kept' } }); assert.deepEqual([rowFor(st, FIVE[0]).sweater, rowFor(st, FIVE[0]).kind, st.read().rows.length], [0, 'kept', 6]);
}));
test('row 9: every slot opens its own promise', () => {
  const s = five().read(), svg = sweater(s.rows), hits = [...svg.matchAll(/data-open="(\w+)"[^>]*aria-label="Row (\d)\. Waiting: ([^,]+),/g)];
  assert.deepEqual(hits.map(h => [s.promises.find(p => p.id === s.rows.find(r => r.id === h[1]).promise).text, Number(h[2]), h[3]]), FIVE.map((t, i) => [t, i + 1, t]));
});
test('row 10: older memories get places without losing a row, and a copy is kept', () => {
  const d = dir(), st = new Store(d, 'UTC'); five(st, [...FIVE, 'cook', 'sing']); const v3 = st.read();
  const v2 = { ...v3, version: 2, rows: v3.rows.map(({ sweater: a, slot: b, ...r }) => r) }, raw = JSON.stringify(v2); fs.writeFileSync(st.file, raw);
  assert.deepEqual(st.read(), v3); st.update(() => {}); assert.equal(fs.readFileSync(st.backup(2), 'utf8'), raw); assert.deepEqual(st.read(), v3);
  st.apply([{ type: 'forget', id: v3.promises[6].id }]); five(st, ['swim']); assert.deepEqual(places(st).at(-1), ['swim', 1, 1]);
});
test('repeats get worse each time but keep the promise’s own picture', () => {
  const base = { id: 'x', kind: 'broken', text: 'go for a run', note: '', day: '2026-12-29', seed: 5, slot: 0, sweater: 0 }, out = [0, 1, 2, 3].map(again => sweater([{ ...base, again }]));
  assert.equal(new Set(out).size, 4); const eyes = s => s.split('fill="#fff" stroke="#222"').length; assert.ok(eyes(out[1]) < eyes(out[2]) && eyes(out[2]) < eyes(out[3]));
  for (const again of [1, 3]) assert.notEqual(sweater([{ ...base, again }]), sweater([{ ...base, again, text: 'read a book' }]));
});

// ---- Guests: no passcode, one private sweater each
const visitor = u => { const h = { 'x-auntie': '1' }; return { h, enter: async () => { const r = await fetch(u + '/api/guest', { method: 'POST', headers: h, body: '{}' }); const c = r.headers.get('set-cookie'); if (c) h.cookie = c.split(';')[0]; return { status: r.status, cookie: c, ...await r.json() }; }, get: x => fetch(u + '/api/' + x, { headers: h }), post: async (x, b = {}) => { const r = await fetch(u + '/api/' + x, { method: 'POST', headers: h, body: JSON.stringify(b) }); return { status: r.status, ...await r.json() }; } }; };
test('guests: each has a private sweater, and nobody can reach the owner\'s', () => live({ mock: true, guests: true, guestDaily: 9, guestTotal: 99 }, async ({ c, u, post }) => {
  await post('say', { text: "I'll call my owner-secret tomorrow" }); const owner = fs.readFileSync(path.join(c.dataDir, 'memory.json'), 'utf8');
  const a = visitor(u), b = visitor(u); assert.deepEqual(await (await a.get('state')).json(), { locked: true }); assert.equal((await a.get('export')).status, 401);
  const e = await a.enter(); assert.match(e.cookie, /HttpOnly; SameSite=Strict/); await b.enter(); assert.notEqual(a.h.cookie, b.h.cookie);
  let r = await a.post('say', { text: "I'll go for a run tomorrow" }); assert.equal(r.state.guest, true); assert.equal(r.state.promises.length, 1);
  await b.post('say', { text: "I'll read a book tomorrow" });
  for (const [v, mine] of [[a, 'run'], [b, 'book']]) { const t = await (await v.get('export')).text() + await (await v.get('sweater.svg')).text() + await (await v.get('state')).text(); assert.ok(t.includes(mine) && !t.includes('owner-secret') && !t.includes(mine === 'run' ? 'book tomorrow' : 'run tomorrow')); }
  const said = JSON.parse(owner).messages.at(-1).id; assert.equal((await a.get('speech/' + said)).status, 404); assert.equal((await a.get('scrap/' + JSON.parse(owner).rows[0].id)).status, 404);
  await a.post('reset'); await a.post('practice', { on: true }); await a.post('skip-day');
  assert.equal(fs.readFileSync(path.join(c.dataDir, 'memory.json'), 'utf8'), owner); assert.equal((await (await b.get('state')).json()).promises.length, 1); assert.equal((await b.get('state').then(r => r.json())).practice, false);
  const again = await b.enter(); assert.equal(again.cookie, null);                       // coming back keeps the same sweater
}));
test('guests: made-up tickets open nothing, and a restart keeps theirs', async () => {
  const c = cfg({ mock: true, guests: true, guestDaily: 9, guestTotal: 99 }); let s = createServer(c), u = await up(s), v = visitor(u); await v.enter(); await v.post('say', { text: "I'll swim tomorrow" }); s.close();
  s = createServer(c); u = await up(s); try {
    assert.equal((await (await fetch(u + '/api/state', { headers: v.h })).json()).promises[0].text, 'swim');
    for (const bad of ['0'.repeat(32), '../../memory', '..', fs.readdirSync(path.join(c.dataDir, 'guests')).find(f => f.length === 32)]) assert.deepEqual(await (await fetch(u + '/api/state', { headers: { cookie: 'auntie_guest=' + bad } })).json(), { locked: true });
    assert.equal((await fetch(u + '/api/guest', { method: 'POST', body: '{}' })).status, 403);
  } finally { s.close(); }
});
test('guests: spending is capped for one, for all, and never touches the owner', () => live({ mock: true, guests: true, guestDaily: 2, guestTotal: 3 }, async ({ u, post }) => {
  const a = visitor(u), b = visitor(u), say = v => v.post('say', { text: 'hello Auntie, how are you' }).then(r => r.status); await a.enter(); await b.enter();
  assert.deepEqual([await say(a), await say(a), await say(a), await say(b), await say(b)], [200, 200, 429, 200, 429]); assert.equal((await post('say', { text: 'hello Auntie, how are you' })).status, 200);
}));
test('guests: the house can be full, closed, or in another time zone', async () => {
  await live({ mock: true, guests: true, guestDaily: 9, guestTotal: 99 }, async ({ u }) => {
    const v = visitor(u); await v.enter(); for (const z of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) { v.h['x-tz'] = z; assert.equal((await (await v.get('state')).json()).today, dayIn(z, new Date())); } v.h['x-tz'] = 'Mars/Base'; assert.equal((await v.get('state')).status, 200);
    const codes = []; for (let i = 0; i < 31; i++) codes.push((await visitor(u).enter()).status); assert.equal(codes.filter(x => x === 200).length, 29); assert.equal(codes.at(-1), 429);
  });
  await live({ mock: true, guests: false }, async ({ u }) => assert.equal((await visitor(u).enter()).status, 403));
});

// ---- The promise lifecycle, attacked
test('a repeated tap never spills onto another promise', () => live({ mock: true }, async ({ c, post }) => {
  const st = five(new Store(c.dataDir, c.timezone)), id = st.read().promises[0].id, tap = { text: 'I did it: call my brother.', act: { id, outcome: 'kept' } };
  const [a, b] = await Promise.all([post('say', tap), post('say', tap)]); assert.deepEqual([a.changes.length, b.changes.length].sort(), [0, 1]);
  assert.deepEqual(st.read().promises.map(p => p.status), ['kept', 'open', 'open', 'open', 'open']); assert.match([a, b].find(r => !r.changes.length).message.text, /already knitted/);
  await post('say', { text: "I didn't call my brother because rain", act: { id, outcome: 'broken', excuse: 'rain' } }); assert.equal(st.read().promises[0].status, 'kept');
}));
test('an AI slip cannot delete or close a promise the words never touched', () => {
  const st = five(), id = st.read().promises[0].id, was = JSON.stringify(st.read().promises);
  for (const [a, words] of [[{ type: 'forget', id }, 'It is snowing here'], [{ type: 'resolve', id, outcome: 'kept' }, "I'll cook dinner tomorrow"], [{ type: 'resolve', id, outcome: 'broken' }, 'I will go to the shop']]) assert.deepEqual(st.apply([a], words), []);
  assert.equal(JSON.stringify(st.read().promises), was);
  for (const words of ['I never promised that', 'Take that off my list', "I didn't say that"]) { const s2 = five(); assert.equal(s2.apply([{ type: 'forget', id: s2.read().promises[0].id }], words)[0].type, 'forgotten'); }
  for (const words of ["I won't be doing that", 'I have to admit I did not', 'Yes, done', 'It is snowing', 'What about my brother?', 'I almost called him', 'I will have called him by Friday']) { const s2 = five(); assert.deepEqual(s2.apply([{ type: 'resolve', id: s2.read().promises[0].id, outcome: 'kept' }], words), [], words); }
  for (const words of ['I called him!', 'We talked for an hour', 'I called my brother', 'Finally rang my brother']) { const s2 = five(); assert.equal(s2.apply([{ type: 'resolve', id: s2.read().promises[0].id, outcome: 'kept' }], words)[0]?.type, 'kept', words); }
});
test('dates: sooner, to today, and an overdue promise moved to today', () => {
  const st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'run', due: day(st, 3) }]); const id = st.read().promises[0].id;
  assert.equal(st.apply([{ type: 'reschedule', id, due: day(st, 0) }])[0].type, 'corrected'); assert.equal(st.read().promises[0].slips, 0);
  st.update(s => { s.dayOffset = 2; }); assert.equal(st.apply([{ type: 'reschedule', id, due: st.today(), excuse: 'busy' }])[0].type, 'postponed'); assert.equal(st.read().promises[0].due, st.today());
  assert.deepEqual(st.apply([{ type: 'correct', id, due: day(st, 9) }]), []);            // nothing changed, so she must not say it did
});
test('undo takes back one turn and nothing else', () => live({ mock: true }, async ({ c, post }) => {
  const st = five(new Store(c.dataDir, c.timezone)); await post('set-voice', { voice: 'aura-2-pandora-en' }); const was = st.read();
  await post('say', { text: "I'll swim tomorrow" }); await post('set-voice', { voice: 'aura-2-hera-en' }); assert.equal(st.read().promises.length, 6);
  assert.equal((await post('undo')).status, 200); const now = st.read(); assert.deepEqual([now.promises, now.rows], [was.promises, was.rows]); assert.equal(now.voice, 'aura-2-hera-en'); assert.equal((await post('undo')).status, 409);
}));
test('a damaged memory file is set aside and the last good copy used', () => {
  const st = five(); st.apply([{ type: 'remember', text: 'likes cocoa' }]); fs.writeFileSync(st.file, '{"version":3,"pro'); assert.equal(st.read().promises.length, 5);
  assert.deepEqual(st.read().facts, ['likes cocoa']); five(st, ['swim']); assert.equal(new Store(path.dirname(st.file), 'UTC').read().promises.length, 6); assert.ok(fs.readdirSync(path.dirname(st.file)).some(f => f.startsWith('memory.damaged-')));
  st.reset(); assert.deepEqual(fs.readdirSync(path.dirname(st.file)), []);
});
test('two quick buttons: both rows keep what she said, and serious ones get no joke', () => live({ mock: true }, async ({ c, post }) => {
  const st = new Store(c.dataDir, c.timezone); five(st, ['run', 'read', 'visit grandma in hospital']); const [a, b, h] = st.read().promises, hit = (p, outcome = 'kept') => post('say', { text: `I did it: ${p.text}.`, act: { id: p.id, outcome } });
  await hit(a); await hit(b); assert.ok(st.read().rows.slice(0, 2).every(r => r.comment.length > 2));
  const r = await hit(h); assert.equal(r.quick, null); assert.equal(st.read().promises[2].status, 'kept'); assert.equal((await post('react', { id: r.react })).message.mood, 'gentle');
}));
test('when the AI is down, nothing changes and your words come back', async () => {
  const b = await brain([500]); try { await live({ openrouterBase: b.base, deepgramBase: b.base }, async ({ c, post }) => { const st = five(new Store(c.dataDir, c.timezone)), was = JSON.stringify(st.read().promises), r = await post('say', { text: "I'll swim tomorrow" }); assert.equal(r.status, 502); assert.equal(r.heard, "I'll swim tomorrow"); assert.match(r.error, /nothing is written down/); assert.equal(JSON.stringify(st.read().promises), was); }); } finally { b.close(); }
});
test('three hundred random lives: no promise is ever lost, swapped or doubled', () => {
  let seed = 42; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  for (let life = 0; life < 300; life++) {
    const st = new Store(dir(), 'UTC'), truth = new Map(); let n = 0;
    st.update(s => { // one write per life keeps this fast; apply() is exercised through a stand-in update
      const real = st.update; st.update = fn => fn(s); st.read = () => s;
      for (let step = 0; step < 25; step++) {
        const open = [...truth].filter(([, p]) => p.status === 'open'), pick = open.length ? open[rnd(open.length)] : null, op = rnd(6), before = JSON.stringify(s.rows.filter(r => r.promise !== pick?.[0]));
        if (op < 2 || !pick) { const text = `chore number ${life}x${n++}`; const [c] = st.apply([{ type: 'add_promise', text, due: day(st, 1 + rnd(5)) }]); truth.set(c.promise, { text, status: 'open', place: [c.sweater, c.slot] }); continue; }
        const [id, p] = pick;
        if (op === 2) { st.apply([{ type: 'resolve', id, outcome: 'kept' }]); p.status = 'kept'; }
        if (op === 3) { st.apply([{ type: 'resolve', id, outcome: 'broken', excuse: 'e' + rnd(3) }]); p.status = 'broken'; }
        if (op === 4) st.apply([{ type: 'reschedule', id, due: day(st, 9 + step), excuse: 'later' }]);
        if (op === 5) { p.text += ' fixed'; st.apply([{ type: 'correct', id, text: p.text }]); }
        assert.equal(JSON.stringify(s.rows.filter(r => r.promise !== id)), before, 'another row changed');
      }
      st.update = real; delete st.read;
    });
    const s = st.read(); assert.equal(s.promises.length, truth.size); assert.equal(new Set(s.rows.map(r => r.sweater + ':' + r.slot)).size, truth.size); assert.ok(s.rows.every(r => r.slot < 5));
    for (const [id, p] of truth) { const q = s.promises.find(q => q.id === id), r = s.rows.filter(r => r.promise === id); assert.equal(r.length, 1); assert.deepEqual([q.text, q.status, r[0].text, [r[0].sweater, r[0].slot]], [p.text, p.status, p.text, p.place]); }
  }
});

// ---- Six designs and the finishing ceremony
test('six designs: truly different, the same after every refresh, and blind to your data', async () => {
  const { DESIGNS } = await import('../lib/designs.js'), { designOf, wardrobe } = await import('../lib/sweater.js');
  assert.deepEqual(DESIGNS.map(d => d.name), ['The Reindeer Disaster', 'Neon Nightmare', 'The Gingerbread Incident', 'The Christmas Explosion', "Grandma's Attic", 'Absolute Nonsense']);
  const flat = d => JSON.stringify([d.left(3, 4), ...Array.from({ length: 200 }, (_, i) => [d.left(i % 20, i), d.right(i % 20, i), d.yoke(i % 56, i % 12), d.trimAt(i % 56, i % 3, 1)])]);
  for (const part of [d => d.base, d => d.collar + d.chest, d => d.hem(0), d => JSON.stringify(d.nice), flat]) assert.equal(new Set(DESIGNS.map(part)).size, 6);
  assert.ok(DESIGNS.every(d => d.nice.length === 5 && new Set(d.nice.map(n => n[0])).size === 5));
  const st = new Store(dir(), 'UTC'); for (let i = 0; i < 32; i++) st.apply([{ type: 'add_promise', text: 'chore ' + i }]); const was = JSON.stringify(st.read()), w = wardrobe(st.read().rows);
  assert.equal(w.length, 7); assert.equal(w[6].design, w[0].design); assert.equal(new Set(w.slice(0, 6).map(x => sweater(x.rows))).size, 6); assert.notEqual(sweater(w[0].rows), sweater(w[6].rows.concat()));
  for (const x of w) { const svg = sweater(x.rows); assert.equal(svg, sweater(structuredClone(x.rows))); assert.ok(!/undefined|NaN|false/.test(svg), x.design); assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length); }
  assert.equal(JSON.stringify(st.read()), was); assert.equal(designOf(0).name, DESIGNS[0].name);
});
test('finishing: five kept or broken rows earn a name, a rosette and a fixed score', async () => {
  const { wardrobe } = await import('../lib/sweater.js'), st = five(), one = () => wardrobe(st.read().rows)[0];
  FIVE.slice(0, 4).forEach((t, i) => end(st, t, i % 2 ? 'broken' : 'kept')); assert.equal(one().done, false); assert.equal(one().title, '');
  st.apply([{ type: 'reschedule', id: st.read().promises[4].id, due: day(st, 5) }]); assert.equal(one().done, false);      // postponed is not an ending
  const before = sweater(one().rows); end(st, FIVE[4], 'kept'); const w = one(); assert.equal(w.done, true); assert.ok(w.title.length > 5); assert.equal(w.ugliness, 40); assert.notEqual(sweater(w.rows), before); assert.match(sweater(w.rows), /, finished: 3 kept, 2 broken/);
  five(st, ['swim']); assert.equal(one().title, w.title); assert.equal(sweater(one().rows), sweater(w.rows)); assert.equal(wardrobe(st.read().rows)[1].done, false);
});

// ---- Learned from a real AI run on 29 December. The quoted lines are hers.
test('a toast may say its numbers in words', async () => {
  const { mismatch } = await import('../lib/auntie.js'), w = { kept: ['cook'], broken: ['run', 'read'], postponed: [], waiting: [], excuses: [{ promise: 'run', excuse: 'too tired' }], from: '2026-12-23', to: '2026-12-29' };
  for (const t of ['The sweater is sixty-seven percent ugly.', 'It is Sixty Seven percent ugly, and you kept one and broke two.', 'I am forty years too old for this.']) assert.equal(mismatch(t, w, 67), '', t);
  for (const t of ['The sweater is sixty-eight percent ugly.', 'You kept two.', 'You said "the moon fell on me".']) assert.notEqual(mismatch(t, w, 67), '', t);
});
test('the same promise with a new day moves, and without one stays', () => {
  const go = (words, due, from = 3) => { const st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'read a book', due: day(st, from) }]); const c = st.apply([{ type: 'add_promise', text: 'read the book', due: day(st, due) }], words)[0]; const s = st.read(); assert.equal(s.promises.length, 1); assert.equal(s.rows.length, 1); return [c.type, s.promises[0].due === day(st, due), s.promises[0].slips]; };
  assert.deepEqual(go("Actually, I'll read the book today.", 0), ['corrected', true, 0]); assert.deepEqual(go("I'll read the book on Friday", 5), ['postponed', true, 1]);
  assert.deepEqual(go("I'll read the book", 0), ['already', false, 0]); assert.deepEqual(go("I'll read the book tomorrow", 1, 1), ['already', true, 0]);
});
test('her words agree with the sweater', async () => {
  const { agree } = await import('../lib/auntie.js'), c = type => [{ type, text: 'go for a run' }];
  const loose = "Too windy, you say? Darling, I knitted that run into your sweater in pale blue, and now it's a loose thread. I've heard many weather excuses in my time, but never one that blew a whole promise away.";
  assert.equal(agree(loose, c('broken')), "Too windy, you say? I've heard many weather excuses in my time, but never one that blew a whole promise away."); assert.equal(agree(loose, c('postponed')), loose);
  assert.ok(!/Shall I mark/.test(agree("An hour on the phone with your brother? I nearly dropped my knitting needles in shock! Shall I mark the call to your brother as kept?", c('kept'))));
  const snow = 'Snowing, is it? Lovely. I have cast on the very first row of your sweater for it, dear, so you will be wearing this weather one day. Tell me more about the snow.';
  assert.equal(agree(snow, []), 'Snowing, is it? Lovely. Tell me more about the snow.'); assert.equal(agree(snow, c('added')), snow);
  assert.ok(agree('It is a loose thread now.', c('broken')).length > 20);
});
test('old excuses are handed to her, but not on a sad day', async () => {
  const { oldExcuses } = await import('../lib/auntie.js'), st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'go for a run' }]); end(st, 'go for a run', 'broken', 'a goose looked at me'); const p = st.read().promises;
  assert.match(oldExcuses("I'll go for a run tomorrow.", p), /"a goose looked at me"/); assert.equal(oldExcuses("I'll read a book", p), ''); assert.equal(oldExcuses("I can't go for a run, my uncle died", p), '');
  const b = await brain([say('Lovely.')]); try { await hear(cfg({ openrouterBase: b.base }), st, "I'll go for a run tomorrow."); assert.match(b.seen[0].messages.at(-1).content, /OLD EXCUSES.*goose/); assert.equal(st.read().messages[0].text, "I'll go for a run tomorrow."); } finally { b.close(); }
});
test('her guess is one worth saying yes to', async () => {
  const ask = async (text, answer, heard) => { const b = await brain([answer]), st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'go for a run' }]); try { const o = await hear(cfg({ openrouterBase: b.base }), st, text, heard); assert.equal(st.read().promises[0].status, 'open'); return o; } finally { b.close(); } };
  let o = await ask('I can go for a run, it was too windy.', say('Lovely.', [{ type: 'add_promise', text: 'go for a run' }]), { unsure: true }); assert.equal(o.guess, "I didn't go for a run, it was too windy."); assert.match(o.message.text, /Did you say: "I didn't go for a run/);
  const odd = "Pull back? I heard it as a strange one, so tell me again what you'd like me to write down for tomorrow."; o = await ask('I will pull back tomorrow.', say(odd, [], { unclear: true, guess: 'I will go to the gym tomorrow.' }), {}); assert.equal(o.guess, '');
  o = await ask('I will pull back tomorrow.', say('Did you mean you will call your brother tomorrow?', [], { unclear: true, guess: 'I will call my brother tomorrow.' }), {}); assert.match(o.guess, /brother/);
});

test('a plain new day moves the promise even when the AI forgets to', async () => {
  const { plainMove } = await import('../lib/auntie.js'), go = async (words, from) => { const b = await brain([say('A book, is it? Which one?')]), st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'read a book', due: day(st, from) }, { type: 'add_promise', text: 'swim', due: day(st, 2) }]); const was = JSON.stringify(st.read().promises[1]); try { const o = await hear(cfg({ openrouterBase: b.base }), st, words); assert.equal(JSON.stringify(st.read().promises[1]), was); return [o.changes[0]?.type, st.read().promises[0].due === day(st, 0), o.message.text]; } finally { b.close(); } };
  let r = await go("Actually, I'll read the book today.", 3); assert.deepEqual(r.slice(0, 2), ['corrected', true]); assert.match(r[2], /Sooner/);
  assert.equal((await go("I'll read the book tomorrow", 0))[0], 'postponed'); for (const w of ['I might read the book today', "I won't read the book today", 'Will I read the book today?', "I'll read today"]) assert.equal((await go(w, 3))[0], undefined, w);
  const p = [{ id: 'a', text: 'read a book', status: 'open', due: '2027-01-09' }]; assert.equal(plainMove("I'll read the book on Friday", p, '2026-12-29').due, '2027-01-01'); assert.equal(plainMove("I'll read the book on Tuesday", p, '2026-12-29').due, '2027-01-05');
});
test('she counts repeats correctly', async () => {
  const { agree } = await import('../lib/auntie.js'), c = again => [{ type: 'broken', text: 'run', again }], line = "Raining again, is it? That's the third time I've heard it, darling. I've marked it broken, so tell me what you'd like to promise next.";
  assert.ok(!/third/.test(agree(line, c(1)))); assert.equal(agree(line, c(2)), line); assert.equal(agree('Resolving that one as kept, dear.', [{ type: 'kept' }]), 'Marking that one as kept, dear.');
});
test('the front page shows ready-made pictures, never the live drawings that made it crawl', async () => {
  const s = createServer(cfg({ mock: true })), u = await up(s);
  try {
    const page = await (await fetch(u + '/')).text(), pics = [...page.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]).filter(p => /sample|design-/.test(p));
    assert.ok(pics.length >= 8);
    for (const p of pics) { assert.match(p, /\.webp$/); const r = await fetch(u + p), b = await r.arrayBuffer(); assert.equal(r.headers.get('content-type'), 'image/webp'); assert.ok(b.byteLength > 5e3 && b.byteLength < 15e4, p); }
  } finally { s.close(); }
});
