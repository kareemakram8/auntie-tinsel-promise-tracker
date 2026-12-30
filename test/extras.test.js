import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { Store, everyIn, nextDue } from '../lib/store.js';
import { encrypt, authorization, vapid, validSub, setReminders, reminders } from '../lib/push.js';
import { checkOnGuests, letter, marjorie, plainNag } from '../lib/extras.js';
import { context } from '../lib/auntie.js';
import { sweater, wardrobe } from '../lib/sweater.js';
import { createServer } from '../server.js';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-x-')), H = { 'x-auntie': '1' };
const cfg = o => ({ dataDir: dir(), secret: 's', passcode: 'cocoa', timezone: 'UTC', model: 'm', voice: 'v', dailyLimit: 50, demo: false, mock: true, guests: true, guestDaily: 60, guestTotal: 400, ...o });
const serve = async (c, fn) => { const s = createServer(c), u = await new Promise(r => s.listen(0, () => r(`http://localhost:${s.address().port}`))); try { await fn(u); } finally { s.closeAllConnections(); s.close(); } };
const jar = u => { const c = new Map(); const go = async (p, data, raw) => { const r = await fetch(u + '/api/' + p, { headers: { ...H, cookie: [...c].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(data !== undefined && { method: 'POST', body: JSON.stringify(data) }) }); for (const l of r.headers.getSetCookie()) { const [, k, v] = l.match(/^([^=]+)=([^;]*)/); /Max-Age=0/.test(l) ? c.delete(k) : c.set(k, v); } return raw ? r : { status: r.status, ...(await r.json().catch(() => ({}))) }; }; return Object.assign(go, { c }); };
const sub = (host = 'https://fcm.googleapis.com/fcm/send/abc') => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { endpoint: host, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') }, ecdh: e }; };

test('push: matches the worked example in RFC 8291', () => {
  const out = encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'), secret: Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url') });
  assert.equal(out.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('push: the signature verifies, and only real push services are accepted', () => {
  const id = vapid(dir()), t = authorization('https://fcm.googleapis.com/x', id).match(/t=([^,]+)/)[1], [h, p, s] = t.split('.');
  assert.ok(crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: id.jwk.x, y: id.jwk.y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
  for (const ok of ['https://fcm.googleapis.com/a', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(validSub(sub(ok)), ok);
  for (const bad of ['http://fcm.googleapis.com/a', 'https://localhost/a', 'https://169.254.169.254/latest', 'https://fcm.googleapis.com.evil.com/a', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com:8443/a', 'https://a@fcm.googleapis.com/']) assert.equal(validSub(sub(bad)), null, bad);
  assert.equal(validSub(null), null); assert.equal(validSub({ endpoint: 'https://fcm.googleapis.com/a', keys: { p256dh: 'x', auth: 'y' } }), null);
});
test('repeats: the next day is right, and past days are skipped', () => {
  assert.equal(nextDue('daily', '2026-12-30', '2026-12-30'), '2026-12-31'); assert.equal(nextDue('daily', '2026-12-01', '2026-12-30'), '2026-12-31');
  assert.equal(nextDue('weekdays', '2027-01-01', '2027-01-01'), '2027-01-04'); assert.equal(nextDue('weekly', '2026-12-28', '2026-12-30'), '2027-01-04'); assert.equal(nextDue('weekly', '2026-12-07', '2026-12-30'), '2027-01-04');
  assert.deepEqual(everyIn("I'll go to the gym every Monday", '2026-12-30'), { every: 'weekly', due: '2027-01-04' }); assert.equal(everyIn('I will read every day', '2026-12-30').every, 'daily'); assert.equal(everyIn('every weekday I will walk', '2026-12-30').every, 'weekdays');
  assert.equal(everyIn('I will call everyone tomorrow', '2026-12-30'), null); assert.equal(everyIn("I didn't go every day", '2026-12-30'), null);
});
test('repeats: keeping one casts on the next, breaking it still counts as again', () => {
  const st = new Store(dir(), 'UTC'), t = st.today(); st.apply([{ type: 'add_promise', text: 'go to the gym', due: t, picture: 'dumbbell' }]); const a = st.read().promises[0]; st.setRepeat(a.id, 'daily');
  let c = st.apply([{ type: 'resolve', id: a.id, outcome: 'broken', excuse: 'too windy' }]); assert.deepEqual(c.map(x => x.type), ['broken', 'repeats']);
  const b = st.read().promises.find(p => p.status === 'open'); assert.equal(b.repeat, 'daily'); assert.ok(b.due > t); assert.equal(st.read().rows.length, 2); assert.equal(st.read().promises[0].repeat, undefined);
  c = st.apply([{ type: 'resolve', id: b.id, outcome: 'broken', excuse: 'too windy' }]); assert.ok(c[0].again >= 1);
  const last = st.read().promises.find(p => p.status === 'open'); st.setRepeat(last.id, ''); assert.deepEqual(st.apply([{ type: 'resolve', id: last.id, outcome: 'kept' }]).map(x => x.type), ['kept']);
});
test('repeats: said out loud, and asked for with the button', () => serve(cfg(), async u => {
  const g = jar(u); await g('guest', {}); const r = await g('say', { text: "I'll go for a run every day" }); const p = r.state.promises[0]; assert.equal(p.text, 'go for a run'); assert.equal(p.repeat, 'daily'); assert.equal(r.changes[0].text, 'go for a run'); assert.equal(r.state.rows[0].text, 'go for a run');
  const d = await g('say', { text: 'I did it: go for a run.', act: { id: p.id, outcome: 'kept' } }); assert.deepEqual(d.changes.map(c => c.type), ['kept', 'repeats']);
  const n = d.state.promises.find(p => p.status === 'open'); assert.equal((await g('repeat', { id: n.id, every: 'hourly' })).status, 400); assert.equal((await g('repeat', { id: n.id, every: '' })).promises.find(p => p.id === n.id).repeat, undefined); assert.equal((await g('repeat', { id: p.id, every: 'daily' })).status, 409);
}));
test('seasons: the sweater on the needles keeps its design, the next one changes', () => {
  const st = new Store(dir(), 'UTC'); st.apply([{ type: 'add_promise', text: 'one' }]); st.update(s => { s.season = 'ramadan'; });
  for (const n of ['two', 'three', 'four', 'five', 'six']) st.apply([{ type: 'add_promise', text: n }]);
  const w = wardrobe(st.read().rows); assert.equal(w[0].design, 'The Reindeer Disaster'); assert.equal(w[1].design, 'The Midnight Lantern'); assert.match(sweater(w[1].rows), /The Midnight Lantern/);
  assert.match(sweater([], w[1].rows[0]), /The Midnight Lantern/);
});
test('keys: open the same sweater elsewhere, once, and leaving brings your own back', () => serve(cfg(), async u => {
  const a = jar(u), b = jar(u), c = jar(u); await a('guest', {}); await b('guest', {}); await a('say', { text: "I'll bake a cake tomorrow" }); await b('say', { text: "I'll phone my dentist tomorrow" });
  await a('my-name', { name: 'Nour <b>' }); const { key } = await a('key', {}); assert.match(key, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal((await b('open', { key: 'AAAA-AAAA' })).status, 404); assert.equal((await b('open', { key: key.toLowerCase().replace('-', ' ') })).status, 200);
  let s = await b('state'); assert.equal(s.promises[0].text, 'bake a cake'); assert.equal(s.visiting, true); assert.equal((await c('open', { key })).status, 404, 'a key works once');
  await b('my-name', { name: 'Omar' }); s = (await b('say', { text: "I'll wash the car tomorrow" })).state; assert.deepEqual(Object.values(s.names).sort(), ['Nour b', 'Omar']); assert.equal(s.names[s.promises.at(-1).by], 'Omar'); assert.equal((await a('state')).promises.length, 2);
  assert.ok(s.family.some(f => f.name === 'Omar' && f.open === 1));
  await b('leave', {}); s = await b('state'); assert.equal(s.promises[0].text, 'phone my dentist'); assert.equal(s.visiting, false);
}));
test('keys: guessing is slowed down, the owner cannot be opened, strangers get nothing', () => serve(cfg(), async u => {
  const g = jar(u); for (let i = 0; i < 10; i++) assert.equal((await g('open', { key: 'ZZZZ-ZZZ' + i })).status, 404); assert.equal((await g('open', { key: 'ZZZZ-ZZZZ' })).status, 429);
  const o = jar(u); await o('login', { passcode: 'cocoa' }); assert.equal((await o('key', {})).status, 404); assert.equal((await o('open', { key: 'x' })).status, 409);
  const s = jar(u); for (const p of ['key', 'repeat', 'season', 'marjorie', 'letter', 'reminders', 'my-name']) assert.equal((await s(p, {})).status, 401, p);
  const f = jar(u); f.c.set('auntie_shared', '../../../etc/passwd'); f.c.set('auntie_guest', 'a'.repeat(32)); assert.equal((await f('state')).locked, true);
}));
test('numbers: only the owner, and never a word anyone said', () => serve(cfg(), async u => {
  const g = jar(u); await g('guest', {}); await g('say', { text: "I'll visit secretplace tomorrow" }); assert.equal((await g('numbers')).status, 404);
  const o = jar(u); await o('login', { passcode: 'cocoa' }); const n = await o('numbers'); assert.equal(n.visitors, 1); assert.equal(n.promises, 1); assert.equal(n.used, 1); assert.doesNotMatch(JSON.stringify(n), /secretplace/); assert.ok(Object.values(n).every(v => typeof v === 'number'));
}));
test('letter and Marjorie: true counts, quoted exactly, kept out of what the AI thinks she said', () => {
  const st = new Store(dir(), 'UTC'); assert.equal(letter(st), null); st.apply([{ type: 'add_promise', text: 'call mum' }, { type: 'add_promise', text: 'go for a run' }, { type: 'add_promise', text: 'read a book' }]);
  const [a, b, c] = st.read().promises; st.apply([{ type: 'resolve', id: a.id, outcome: 'kept' }, { type: 'resolve', id: b.id, outcome: 'broken', excuse: 'It was too windy.' }]);
  const l = letter(st).text; assert.match(l, /made 3 promises/); assert.match(l, /One was kept: "call mum"/); assert.match(l, /One was broken/); assert.match(l, /"It was too windy"/); assert.ok(l.split(' ').length < 160);
  const m = marjorie(st); assert.equal(m.who, 'marjorie'); assert.doesNotMatch(context(st), new RegExp(m.text.slice(0, 20)));
  st.apply([{ type: 'resolve', id: c.id, outcome: 'broken', excuse: 'my grandfather died' }]); assert.match(marjorie(st).text, /look after yourself/); assert.doesNotMatch(letter(st).text, /died/);
});
test('check-ins: only visitors who asked, once a day, no promise on the lock screen, dead browsers dropped', async () => {
  const c = cfg(), mk = n => { const d = path.join(c.dataDir, 'guests', n.repeat(32)); fs.mkdirSync(d, { recursive: true }); const st = new Store(d, 'UTC'); st.apply([{ type: 'add_promise', text: 'call secretfriend' }]); return [d, st]; };
  const [d1, s1] = mk('a'), [, s2] = mk('b'), x = sub(), y = sub('https://web.push.apple.com/gone'), sent = []; setReminders(d1, [{ endpoint: x.endpoint, keys: x.keys, zone: 'UTC' }, { endpoint: y.endpoint, keys: y.keys, zone: 'UTC' }]);
  const send = async (url, o) => { sent.push([url, o]); return { ok: url === x.endpoint, status: url === x.endpoint ? 201 : 410 }; };
  assert.deepEqual(await checkOnGuests(c, vapid(c.dataDir), send), { asked: 1, sent: 1 }); assert.equal(s1.read().messages.length, 1); assert.match(s1.read().messages[0].text, /secretfriend/); assert.equal(s2.read().messages.length, 0); assert.equal(reminders(d1).length, 1);
  const raw = sent[0][1].body, salt = raw.subarray(0, 16), pub = raw.subarray(21, 86), k = (ikm, s, i, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, i, n)), ikm = k(x.ecdh.computeSecret(pub), Buffer.from(x.keys.auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), x.ecdh.getPublicKey(), pub]), 32);
  const dc = crypto.createDecipheriv('aes-128-gcm', k(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16), k(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12)); dc.setAuthTag(raw.subarray(-16)); const text = Buffer.concat([dc.update(raw.subarray(86, -16)), dc.final()]).toString(); assert.match(text, /voicemail/); assert.doesNotMatch(text, /secretfriend/);
  assert.deepEqual(await checkOnGuests(c, vapid(c.dataDir), send), { asked: 0, sent: 0 });
});
test('old memories open unchanged', () => {
  const d = dir(), old = { version: 3, dayOffset: 0, promises: [{ id: 'aaaaaaaa', text: 'read', due: '2026-12-29', firstDue: '2026-12-29', status: 'kept', made: '2026-12-29', excuses: [], slips: 0, nagged: '', nags: 0, picture: '', closed: '2026-12-29', at: 1 }], facts: ['x'], rows: [{ id: 'bbbbbbbb', promise: 'aaaaaaaa', kind: 'kept', text: 'read', note: '', day: '2026-12-29', seed: 5, comment: '', picture: '', sweater: 0, slot: 0 }], messages: [], usage: { day: '', count: 0 } };
  fs.writeFileSync(path.join(d, 'memory.json'), JSON.stringify(old)); const st = new Store(d, 'UTC'); assert.deepEqual(st.read(), old); assert.match(sweater(st.read().rows), /The Reindeer Disaster/); st.apply([{ type: 'add_promise', text: 'walk' }]); assert.deepEqual(st.read().promises[0], old.promises[0]);
});
import { askedFor, describe, parting, readList } from '../lib/spoken.js';
test('spoken questions: understood when plain, never mistaken for a promise or an answer', () => {
  for (const [t, k] of [['What have I promised?', 'list'], ['Auntie, read me my promises please.', 'list'], ['What do I have to do today?', 'list'], ['What does my sweater look like?', 'sweater'], ['Describe my sweater', 'sweater'], ['Goodbye, Auntie!', 'bye'], ['Stop listening.', 'bye'], ['Okay, that\u2019s all, thank you.', 'bye'], ['Take that back.', 'undo'], ['Say that again', 'again'], ['Ask Marjorie', 'marjorie'], ['Read my Christmas letter', 'letter'], ['Help!', 'help'], ...['Goodbye, Aunty.', 'Goodbye, anti.', 'Good bye, aunt', 'Goodbye, Auntie Tinsel.', 'Goodbye, Andy.', 'Goodbye, on tea.', 'Bye, Auntie!', 'Okay, bye bye, auntie.', 'Thank you, Auntie. Goodbye.', 'Goodbye, auntie, see you tomorrow.', 'Good night, Auntie.', 'See you later, Auntie', 'Talk to you later, auntie.', 'Bye for now', 'Stop.', 'Stop it', 'Turn off the microphone', 'Turn off my mic please', 'Turn the microphone off', 'Switch it off', 'I have to go.', 'I have to go now, goodbye auntie', "I've got to go, bye", 'That\'s enough, thank you', 'Nothing else, thanks', 'No, that\'s all', 'We\'re done', 'Go to sleep, auntie', 'Okay, enough for today', 'End the conversation', 'Mute the microphone', 'See you on Monday'].map(t => [t, 'bye'])]) assert.equal(askedFor(t), k, t);
  for (const t of ["I'll say goodbye to my boss tomorrow", 'I promised to call my brother', "I'll read my list to mum", 'I called him, goodbye', 'I will help mum', "I'll buy a sweater", 'yes', 'no', "I didn't do it", 'I will ring Marjorie tomorrow', 'I stopped smoking', 'I took it back to the shop', 'I did it', 'Goodbye party tomorrow', "Goodbye, I'll call my brother", 'Bye, I went for a run', 'Say goodbye to Sara', 'See you at my brother\'s', 'I said goodbye to him', 'Buy a present tomorrow', "I'm done", "I'm done with my homework", 'I have to go to the gym tomorrow', "I'm going for a run", 'Stop smoking', "I'll stop eating sugar", 'I need to leave work early', 'Turn off the oven tomorrow', 'I went to sleep', 'I finished', 'I want to go to Paris', 'No more sugar this week', 'Thank you, Auntie', "I didn't say goodbye"]) assert.equal(askedFor(t), null, t);
});
test('spoken questions: the answers match the records and never reach the AI', () => serve(cfg({ mock: false, openrouterBase: 'http://127.0.0.1:9', deepgramBase: 'http://127.0.0.1:9' }), async u => {
  const g = jar(u); await g('guest', {}); let r = await g('say', { text: 'What have I promised?' }); assert.equal(r.status, 200); assert.match(r.message.text, /list is empty/); assert.equal(r.asked, 'list');
  r = await g('say', { text: 'What does my sweater look like?' }); assert.match(r.message.text, /only a collar/); assert.equal((await g('say', { text: 'goodbye auntie' })).message.id, 'quick-bye-0');
}));
test('spoken questions: list, description, and taking back after asking', () => serve(cfg(), async u => {
  const g = jar(u); await g('guest', {}); await g('say', { text: "I'll call my brother tomorrow" }); let r = await g('say', { text: 'What have I promised?' });
  assert.match(r.message.text, /one promise waiting\. Call my brother, due tomorrow\./); r = await g('say', { text: 'Describe my sweater' }); assert.match(r.message.text, /The Reindeer Disaster, and it has one of five rows\. Row one, call my brother/); assert.equal(r.state.promises.length, 1);
  r = await g('say', { text: 'Take that back' }); assert.equal(r.asked, 'undo'); assert.equal(r.state.promises.length, 0); assert.match(r.message.text, /Taken back/);
}));
test('spoken questions: late, far and many promises are read properly', () => {
  const s = { promises: ['2026-12-20', '2026-12-29', '2026-12-30', '2027-01-02', '2027-02-14', '2027-03-01', '2027-03-02', '2027-03-03'].map((due, i) => ({ text: 'task ' + 'abcdefgh'[i], due, status: 'open' })), rows: [] };
  const t = readList(s, '2026-12-30'); for (const w of ['eight promises', 'it was due ten days ago', 'it was due yesterday', 'due today', 'due on Saturday', 'due on February 14', 'And two more']) assert.ok(t.includes(w), w); assert.match(describe(s), /only a collar/);
});
test('goodbye after some news: the news is written down first', async () => {
  assert.equal(parting('I called my brother. Goodbye, Auntie!'), 'I called my brother.'); assert.equal(parting("I'll go for a run tomorrow, okay, bye auntie."), "I'll go for a run tomorrow.");
  for (const t of ['Goodbye, Auntie.', 'I said goodbye', "I'll say goodbye to him", 'I have to go, goodbye', 'Say it, bye', "I'll call my brother tomorrow."]) assert.equal(parting(t), null, t);
  await serve(cfg(), async u => { const g = jar(u); await g('guest', {}); const r = await g('say', { text: "I'll call my brother tomorrow. Goodbye, Auntie!" }); assert.equal(r.bye, true); assert.equal(r.state.promises[0].text, 'call my brother'); assert.equal((await g('say', { text: 'What have I promised?' })).bye, undefined); });
});
