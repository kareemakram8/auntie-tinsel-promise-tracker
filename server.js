import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib/config.js';
import { hosted } from './lib/gateway.js';
import { Store, clean, dayIn, EVERY, everyIn } from './lib/store.js';
import { bare, confesses, meant, putOff } from './lib/checkin.js';
import { hear, plainMove, unsettled, nag, toast, remark, plainly, tender, QUICK } from './lib/auntie.js';
import { gzipSync } from 'node:zlib';
import { story, LINES } from './lib/story.js';
import { DESIGNS, SEASONS } from './lib/designs.js';
import { vapid, validSub, reminders, setReminders } from './lib/push.js';
import { HELP, askedFor, describe, parting, readList } from './lib/spoken.js';
import { Keys, familyTable, letter, marjorie, nameOf, numbers } from './lib/extras.js';
import { listen, speak, pieces, key, VOICES, SAMPLE, HEARING } from './lib/voice.js';
import { sweater, scrap, ugliness, tally, wardrobe } from './lib/sweater.js';

// Everything the page needs is loaded once at startup, so the page and the
// server behind it are always the same version. BUILD names that version.
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const FILES = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/extras.js': ['extras.js', 'text/javascript; charset=utf-8'], '/handsfree.js': ['handsfree.js', 'text/javascript; charset=utf-8'], '/extras.css': ['extras.css', 'text/css; charset=utf-8'], '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'], '/manifest.json': ['manifest.json', 'application/manifest+json'],
  '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'], '/icon-mask.png': ['icon-mask.png', 'image/png'],
  '/bagel.woff2': ['bagel.woff2', 'font/woff2'], '/atkinson-400.woff2': ['atkinson-400.woff2', 'font/woff2'], '/atkinson-700.woff2': ['atkinson-700.woff2', 'font/woff2'] };
const PAGE = Object.fromEntries(Object.entries(FILES).map(([url, [f, type]]) => [url, [fs.readFileSync(path.join(PUBLIC, f)), type]]));
// A made-up sweater for the front door and the first-visit samples. Nobody's promises.
// Six more, one for each design, for the rail on the landing page. All invented.
const MIX = ['kept', 'broken', 'kept', 'excuse', 'kept', 'broken', 'kept'], THINGS = ['call my brother', 'go for a run', 'read a book', 'go to the gym', 'study maths', 'cook dinner', 'walk the dog', 'wrap the gifts', 'go to bed early', 'clean my room'];
// The front page shows ready-made pictures of these (public/*.webp). Drawn live, their blinking lights make the
// browser repaint every stitch over and over. If the drawing changes, take the pictures again from the .svg addresses.
for (const n of ['sample', ...DESIGNS.map((_, i) => `design-${i}`)]) PAGE[`/${n}.webp`] = [fs.readFileSync(path.join(PUBLIC, `${n}.webp`)), 'image/webp'];
DESIGNS.forEach((d, n) => { PAGE[`/design-${n}.svg`] = [sweater(Array.from({ length: 5 }, (_, i) => ({ id: `d${n}${i}`, slot: i, sweater: n, kind: MIX[(n * 2 + i) % 7], text: THINGS[(n * 3 + i) % 10], seed: n * 977 + i * 131 + 3, note: '', day: '2026-12-25', slips: 0, again: n % 2 && i === 4 ? 1 : 0 }))), 'image/svg+xml']; });
PAGE['/sample.svg'] = [sweater([['kept', 'call my brother', 5], ['broken', 'go for a run', 24], ['excuse', 'read a book', 3], ['broken', 'go for a run', 8, 1], ['pending', 'wrap the gifts', 2]].map(([kind, text, seed, again = 0], i) => ({ id: `s${i}`, kind, text, seed, again, note: '', day: '2026-12-25', slips: kind === 'excuse' ? 2 : 0 }))), 'image/svg+xml'];
// Away from Fly.io everybody arrives through one proxy, so the address is in another header.
const visitorIp = req => String(req.headers['fly-client-ip'] || (hosted() && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress).slice(0, 64);
export const BUILD = crypto.createHash('sha256').update(['server.js', ...['lib', 'public'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).sort().map(f => path.join(d, f)))].map(f => fs.readFileSync(path.join(ROOT, f))).join('\0')).digest('hex').slice(0, 10);
const MARJORIE_VOICE = v => v === 'aura-2-pandora-en' ? 'aura-2-hera-en' : 'aura-2-pandora-en';   // never the same voice as Auntie
class Oops extends Error { constructor(status, msg, heard) { super(msg); this.status = status; this.heard = heard; } }

export function createServer(cfg) {
  if (!cfg.passcode) throw new Error('No passcode set. Run setup.sh, or set PASSCODE.');
  const mac = v => crypto.createHmac('sha256', cfg.secret).update(v).digest('hex');
  const same = (a, b) => crypto.timingSafeEqual(Buffer.from(mac(a)), Buffer.from(mac(b)));
  const session = mac('session:' + cfg.passcode);
  const authed = req => same(cookie(req, 'auntie'), session);
  let fails = [];                                  // recent wrong passcodes: { at, who }
  const known = mac('known-device');               // a browser that has logged in before is never locked out by strangers
  const cookie = (req, name) => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
  const audio = new Map();                         // voice and words -> mp3
  const voiceOf = s => VOICES.some(v => v.id === s.voice) ? s.voice : cfg.voice;
  const view = st => { const s = st.read(); return { build: BUILD, today: st.today(s), promises: s.promises, facts: s.facts, messages: s.messages.slice(-40), checkins: (s.checkins || []).slice(-120), rows: s.rows.toSorted((a, b) => a.sweater - b.sweater || a.slot - b.slot), ugliness: ugliness(s.rows), counts: tally(s.rows), sweaters: wardrobe(s.rows).map(({ rows, ...w }) => w), designs: DESIGNS.map(d => d.name), season: s.season || '', seasons: Object.entries(SEASONS).map(([id, d]) => ({ id, name: d.name })), names: s.names || {}, family: familyTable(s) }; };
  // Keeps the recording, or the one in progress, so asking twice costs once.
  const record = (text, voice, file) => {
    const key = `${voice}:${text}`;
    if (!audio.has(key)) {
      // Story lines never change, so each is recorded once and kept on disk.
      const job = file && fs.existsSync(file) ? Promise.resolve(fs.readFileSync(file)) : speak(cfg, text, voice).then(mp3 => { if (file && mp3) fs.writeFileSync(file, mp3); return mp3; }); audio.set(key, job); job.catch(() => audio.delete(key));
      if (audio.size > 300) audio.delete(audio.keys().next().value);
    }
    return audio.get(key);
  };
  // Words that never change are kept on disk, one file per voice, shared by everyone.
  const fixed = (name, text, voice) => { const dir = path.join(cfg.dataDir, 'fixed-voice'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${voice}-${name}-${crypto.createHash('sha256').update(text).digest('hex').slice(0, 8)}.mp3`); };
  // Records her gasps ahead of time, one after another, once for each voice in use.
  const rehearsed = new Set();
  const rehearse = async v => {
    if (cfg.mock || rehearsed.has(v)) return; rehearsed.add(v);
    for (const [kind, list] of Object.entries(QUICK)) for (const [n, t] of list.entries()) { const f = fixed(`quick-${kind}-${n}`, t, v); if (!fs.existsSync(f)) await record(t, v, f).catch(() => { rehearsed.delete(v); }); }
  };
  const play = async (res, text, voice, file) => {
    const mp3 = await record(text, voice, file);
    return mp3 ? send(res, 200, 'audio/mpeg', mp3) : send(res, 204, 'text/plain', '');
  };

  // One home is one person's memory: the real sweater, a practice one, and the
  // turn in progress. The owner has one. Every guest gets their own.
  const till = new Store(path.join(cfg.dataDir, 'guests'), cfg.timezone);   // counts what all guests spend together
  const linkFile = t => path.join(cfg.dataDir, 'guests', 'links', mac('link:' + t).slice(0, 32)), hex32 = v => /^[0-9a-f]{32}$/.test(v);
  // Which browser is speaking. Only used to put a name beside a promise.
  const ticketOf = req => { const s = cookie(req, 'auntie_shared'); return hex32(s) && fs.existsSync(linkFile(s)) ? s : cookie(req, 'auntie_guest'); };
  const who = req => { const t = authed(req) ? '' : ticketOf(req); return hex32(t) ? mac('who:' + t).slice(0, 12) : ''; };
  const openHome = (dataDir, guest = false, zone = cfg.timezone) => {
    let speaker = '';                                // on a shared sweater, who is talking in this turn
    // Start recording the moment she knows what to say.
    const warm = message => { const v = message.who === 'marjorie' ? MARJORIE_VOICE(voiceOf(real.read())) : voiceOf(real.read()); pieces(message.text).slice(0, 2).forEach(p => record(p, v).catch(() => {})); return message; };
    // `real` is your sweater. Practice has a memory of its own, so rehearsing,
    // skipping days and starting over can never touch it.
    const real = new Store(dataDir, zone), practiceDir = path.join(dataDir, 'practice'), flag = path.join(dataDir, 'practice-on');
    fs.mkdirSync(practiceDir, { recursive: true, mode: 0o700 });
    const practice = new Store(practiceDir, zone);
    let store = fs.existsSync(flag) ? practice : real;
    let queue = Promise.resolve();                   // one conversation turn at a time
    let before = null;                               // { was, last }: memory before the last turn, for undo
    const inTurn = fn => (queue = queue.then(fn, fn));

    let held = null;                                 // words waiting for your yes: { text, at }

    const state = () => { const r = real.read(); return { ...view(store), voice: voiceOf(r), voices: VOICES, thinking: QUICK.thinking, lines: Object.fromEntries(['hands', 'huh', 'oops', 'bye'].map(k => [k, { id: `quick-${k}-0`, text: QUICK[k][0], mood: k === 'bye' ? 'proud' : 'cheerful' }])), mock: cfg.mock, repeats: EVERY, practice: store === practice, skipped: practice.read().dayOffset, ahead: store === real ? r.dayOffset : 0, guest }; };
    const spend = () => { if (!real.spend(guest ? cfg.guestDaily : cfg.dailyLimit) || (guest && !till.spend(cfg.guestTotal))) throw new Oops(429, "Auntie has talked herself hoarse for today. She'll be back tomorrow."); };

    // Asks out loud, and remembers what a "yes" would mean.
    const check = (text, message, doubts = [], heard) => {
      // Demo mode only, and only for the owner's own words: why she asked, to help tune her ears.
      if (cfg.demo && heard && !guest) console.log(`${new Date().toISOString()} asked because of ${heard.unsure ? 'unclear audio' : 'an odd sentence'}. First ear: "${heard.text}". Second ear: "${heard.also || 'same'}". Unsure of: ${doubts.join(', ') || 'nothing'}. Guess: "${text}"`);
      warm(message);
      before = null; held = { text, at: Date.now() };
      return { unsure: true, heard: text, doubts, message, state: state() };
    };
    // A plain yes or no to "Did you say...?"
    const answered = text => {
      if (!held || Date.now() - held.at > 3e5) return null;
      const answer = text.toLowerCase().replace(/[^a-z' ]/g, '').trim();
      if (/^(yes|yeah|yep|yup|correct|exactly|right|that's right|that's it)( (yes|please|auntie|dear|that's right|i did|exactly))*$/.test(answer)) return certain(held.text) || converse(held.text);
      if (!/^(no|nope|nah)( (no|auntie|that's not right|i didn't))*$/.test(answer)) return null;
      held = null;
      return { message: store.say('auntie', 'Never mind me, then. Say it again, nice and slowly.', { mood: 'gentle' }), state: state() };
    };
    // Certain outcomes: from a button, or from a sentence that leaves no doubt.
    // Nothing here waits for the model, so the sweater can move at once.
    let owed = null;                                 // the change she still has to remark on
    const settle = (text, action, apply = () => store.apply([action], null, action.outcome === 'kept' ? text : '')) => {
      const was = store.read(), changes = (apply() || []).filter(c => ['kept', 'broken', 'postponed', 'repeats'].includes(c.type));
      if (!changes.length) return null;
      held = null; const said = store.say('you', text), kind = changes[0].type, n = crypto.randomInt(QUICK[kind].length);
      before = { was, last: said.id }; const soft = tender(changes[0].text); store.answer(''); owed = { ...changes[0], turn: said.id, words: text, gasp: soft ? '' : QUICK[kind][n] };
      store.comment(changes, soft ? 'Thank you for telling me, dear.' : QUICK[kind][n]);   // until her longer remark arrives
      return { changes, heard: text, react: said.id, quick: soft ? null : { id: `quick-${kind}-${n}`, text: QUICK[kind][n], mood: { kept: 'proud', broken: 'scandalized', postponed: 'suspicious' }[kind] }, state: state() };
    };
    const certain = (text, act) => {
      if (act && typeof act === 'object') {
        const excuse = clean(act.excuse, 200), p = store.read().promises.find(p => p.id === act.id);
        // A second tap, a retry or another tab. It is settled, and must never spill onto another promise.
        if (!p || p.status !== 'open') return { changes: [], heard: text, message: store.say('auntie', p ? `I have already knitted that one, dear. It says ${p.status}.` : 'That one is no longer on my list, dear.', { mood: 'gentle' }), state: state() };
        if (tender(excuse)) return null;                 // a sad reason is never met with neon yarn
        const done = settle(text, act.outcome === 'later' ? { type: 'reschedule', id: act.id, due: act.due, excuse } : { type: 'resolve', id: act.id, outcome: act.outcome, excuse });
        if (done) return done;
      }
      if (tender(text)) return null;
      const s = store.read(), open = s.promises.filter(p => p.status === 'open'), fact = plainly(text, s.promises); if (fact) { choosing = null; return settle(text, { type: 'resolve', ...fact }); }
      // "Actually, I didn't," just after they said they had. If she has not asked about it, it has to sound like taking something back.
      const last = s.checkins?.at(-1), fresh = last?.outcome === 'kept' && !last.replaced && Date.now() - Date.parse(last.at) < 3e5 && /^\W*(actually|no|wait|sorry|honestly|okay|ok|well|the truth|to be honest)\b|\b(lied|lying|fibbed|made (it|that) up|a lie|true)\b/i.test(text);
      const boast = store.asking(s) || (fresh && { promise: last.promise }); if (boast && confesses(text)) return settle(text, {}, () => store.confess(boast.promise, bare(text)?.excuse || ''));
      // "Which one, dear?" was her last word, and this names one.
      if (choosing && Date.now() - choosing.at < 3e5) { const c = choosing; choosing = null; const w = new Set(key(text)), hits = open.filter(p => key(p.text).some(k => !['my', 'go', 'for'].includes(k) && w.has(k))); if (hits.length === 1 && text.split(' ').length < 9 && !/\b(not|no|will)\b|n't|'ll/i.test(text)) return settle(text, { type: 'resolve', id: hits[0].id, outcome: c.outcome, excuse: c.excuse }); }
      const later = putOff(text) && meant(s, store.today(s)), move = later && plainMove(text, s.promises, store.today(s), later); if (move?.due > later.due) return settle(text, move);
      const it = bare(text); if (!it || !open.length) return null;
      const p = meant(s, store.today(s)); if (p) return settle(text, { type: 'resolve', id: p.id, ...it });
      choosing = { ...it, at: Date.now() }; store.say('you', text);
      const list = open.slice(0, 3).map(p => p.text), message = store.say('auntie', `Which one, dear? ${list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list.at(-1)}` : list[0]}${open.length > 3 ? ', or something else' : ''}?`, { mood: 'suspicious' }); before = null;
      return { changes: [], heard: text, message: warm(message), state: state() };
    };
    let choosing = null;
    const signed = (changes, text) => {
      const fresh = changes.filter(c => c.type === 'added'), again = fresh.length === 1 && everyIn(text, store.today());
      store.sign(fresh.map(c => c.promise), speaker);
      if (again) { const p = store.setRepeat(fresh[0].promise, again.every, again.due); if (p) Object.assign(fresh[0], { text: p.text, due: p.due, every: p.repeat }); }
    };
    const leaving = (rest, out) => rest && !out.unsure ? { ...out, bye: true } : out;      // she answers first, then her ears close
    const takeBack = () => {
        const b = before; before = null;
        if (!b) throw new Oops(409, 'There is nothing to take back.');
        // Something newer has happened, such as a scheduled voicemail. Do not wipe it.
        const ok = store.update(s => { if (s.messages.at(-1)?.id !== b.last) return false; for (const k of ['promises', 'rows', 'facts', 'messages', 'checkins', 'asking']) s[k] = b.was[k]; return true; });
        if (!ok) throw new Oops(409, 'Too late to take that back, dear. Just tell me what I got wrong.');
    };
    // Questions about what is already written down. An answer does not get in the way of taking back the turn before it.
    const tellThem = text => {
      const kind = askedFor(text); if (!kind) return null;
      if (kind === 'undo') { if (!before) return null; takeBack(); return { heard: text, asked: kind, message: warm(store.say('auntie', 'Taken back, dear. What did you really say?', { mood: 'gentle' })), state: state() }; }
      if (kind === 'bye') return { heard: text, asked: kind, message: { id: 'quick-bye-0', text: QUICK.bye[0], mood: 'proud' }, state: state() };
      const s = store.read(), last = s.messages.filter(m => m.role === 'auntie' && !m.unread).at(-1);
      if (kind === 'again') return last ? { heard: text, asked: kind, message: last, state: state() } : null;
      const l = kind === 'letter' && letter(store); if (kind === 'letter' && !l) return null;
      const m = kind === 'marjorie' ? marjorie(store) : store.say('auntie', { list: readList(s, store.today()), sweater: describe(s), help: HELP, letter: l?.text }[kind], kind === 'letter' ? { mood: 'proud', letter: true } : { mood: 'cheerful', told: true });
      if (before) before.last = m.id;
      return { heard: text, asked: kind, message: warm(m), state: state() };
    };
    const converse = async (text, heard) => {
      held = null; choosing = null;
      const was = store.read(), still = unsettled(store, text);
      if (still) { before = { was, last: still.message.id }; warm(still.message); return { ...still, heard: text, state: state() }; }
      const out = await hear(cfg, store, text, heard).catch(e => {
        console.error(new Date().toISOString(), e.message);
        throw new Oops(502, 'I dropped a stitch, dear, so nothing is written down yet. Your words are still in the box. Try again in a moment.', text);
      });
      if (out.unclear) return check(out.guess || text, out.message, heard?.doubts, heard);
      before = { was, last: out.message.id }; warm(out.message); signed(out.changes, text);
      return { ...out, heard: text, state: state() };
    };

    // The sweater asked for, or the one she is working on.
    const oneSweater = n => { const all = wardrobe(store.read().rows); return ((n !== null && all.find(w => w.n === Number(n))) || all.at(-1))?.rows || []; };

    const routes = {
      'GET /api/state': async () => { rehearse(voiceOf(real.read())); return state(); },
      'GET /api/sweater.svg': async (req, res) => { const q = new URL(req.url, 'http://x').searchParams, all = oneSweater(q.get('n')), upto = q.get('upto'); send(res, 200, 'image/svg+xml', sweater(upto === null ? all : all.filter(r => r.slot < Number(upto)), all[0])); },   // `upto` leaves the last rows off, for the film
      'GET /api/export': async (req, res) => { res.setHeader('content-disposition', 'attachment; filename="auntie-tinsel-memory.json"'); send(res, 200, 'application/json', JSON.stringify(store.read(), null, 2)); },
      'POST /api/say': async req => {
        const sent = JSON.parse(await body(req, 1e4)), text = clean(sent.text, 1000);
        if (!text) throw new Oops(400, 'Say something, dear.');
        return inTurn(async () => { spend(); speaker = who(req); const rest = !sent.act && parting(text), t = rest || text; return leaving(rest, (!sent.act && tellThem(t)) || certain(t, sent.act) || answered(t) || await converse(t)); });
      },
      // Her remark on something already settled. It runs beside other turns, so it never holds up the next one.
      'POST /api/react': async req => {
        const { id } = JSON.parse(await body(req, 1e3)), job = owed, st = store;
        if (!job || job.turn !== id) return { message: null };
        owed = null;
        const stands = () => st === store && st.read().messages.some(m => m.id === id);
        const message = await remark(cfg, st, job, stands, job.gasp, job.words);
        if (!message) return { message: null };
        if (before?.last === id) before.last = message.id;
        warm(message);
        return { message, state: state() };
      },
      'POST /api/voice': async req => {
        const type = req.headers['content-type'] || '';
        if (!/^audio\//.test(type)) throw new Oops(415, 'That is not a voice note.');
        const clip = await body(req, 10e6);
        if (clip.length < 200) throw new Oops(400, 'That recording was empty. Try again.');
        return inTurn(async () => {
          spend(); speaker = who(req);
          const heard = await listen(cfg, clip, type, store.read().promises.filter(p => p.status === 'open').map(p => p.text));
          const all = clean(heard.text, 1000), rest = parting(all), text = rest || all;
          if (!text) throw new Oops(422, "I couldn't make that out. Speak up, dear.");
          return leaving(rest, tellThem(text) || answered(text) || (!heard.unsure && certain(text)) || await converse(text, heard));
        });
      },
      // Takes back the last turn, for when she misheard. Spending is not refunded.
      'POST /api/undo': async () => inTurn(async () => { takeBack(); return { state: state() }; }),
      'POST /api/nag': async () => inTurn(async () => { before = null; if (store.dueForNag().length) spend(); return { message: await nag(cfg, store), state: state() }; }),
      'POST /api/toast': async () => inTurn(async () => {
        const w = store.week();
        if (!w.kept.length && !w.broken.length && !w.postponed.length) throw new Oops(409, 'Nothing to toast yet, dear. Keep, break or postpone a promise first.');
        spend(); before = null;
        return { ...(await toast(cfg, store, wardrobe(store.read().rows).findLast(w => w.counts.pending < w.rows.length)?.ugliness ?? 0)), state: state() };
      }),
      'POST /api/read': async req => { const { id } = JSON.parse(await body(req, 1e3) || '{}'); store.update(s => s.messages.forEach(m => { if (m.id === id) delete m.unread; })); return state(); },
      'POST /api/set-voice': async req => {
        const { voice } = JSON.parse(await body(req, 1e3));
        if (!VOICES.some(v => v.id === voice)) throw new Oops(400, 'I do not have that voice, dear.');
        real.update(s => { s.voice = voice; }); rehearse(voiceOf(real.read())); return state();
      },
      'POST /api/reset': async () => inTurn(async () => { const { usage, voice, season, names } = store.read(); store.reset(); store.update(s => { s.usage = usage; if (voice) s.voice = voice; if (season) s.season = season; if (names) s.names = names; }); before = held = null; return state(); }),
      'POST /api/skip-day': async () => inTurn(async () => {
        if (store !== practice) throw new Oops(409, 'Only the practice calendar can be skipped, dear.');
        before = held = null; store.update(s => { s.dayOffset++; }); return state();
      }),
      // Undoes days skipped on the real calendar by an earlier version.
      'POST /api/today': async () => inTurn(async () => { before = held = null; real.update(s => { s.dayOffset = 0; }); return state(); }),
      'POST /api/practice': async req => {
        const { on } = JSON.parse(await body(req, 1e3));
        return inTurn(async () => {
          before = held = null;
          if (on) { practice.reset(); fs.writeFileSync(flag, '', { mode: 0o600 }); store = practice; } else { fs.rmSync(flag, { force: true }); store = real; }
          return state();
        });
      },
      // ---- Extras. None of these talk to the AI. Speaking still costs a little, so those two count as a turn.
      'POST /api/repeat': async req => { const { id, every } = JSON.parse(await body(req, 1e3)); return inTurn(async () => { before = null; if (every && !EVERY.includes(every)) throw new Oops(400, 'I do not know that day, dear.'); if (!store.setRepeat(id, every)) throw new Oops(409, 'That one is already settled, dear.'); return state(); }); },
      'POST /api/season': async req => { const { season } = JSON.parse(await body(req, 1e3)); if (season && !SEASONS[season]) throw new Oops(400, 'I have no pattern for that, dear.'); return inTurn(async () => { before = null; store.update(s => { if (season) s.season = season; else delete s.season; }); return state(); }); },
      'POST /api/marjorie': async () => inTurn(async () => { spend(); before = null; return { message: warm(marjorie(store)), state: state() }; }),
      'GET /api/letter': async () => letter(store) || (() => { throw new Oops(409, 'I need something to write about, dear. Keep or break a promise first.'); })(),
      'POST /api/letter': async () => inTurn(async () => { const l = letter(store); if (!l) throw new Oops(409, 'I need something to write about, dear.'); spend(); before = null; return { message: warm(store.say('auntie', l.text, { mood: 'proud', letter: true })), state: state() }; }),
      'GET /api/reminders': async req => ({ key: vapid(cfg.dataDir).publicKey, on: reminders(dataDir).map(s => crypto.createHash('sha256').update(s.endpoint).digest('hex')) }),
      'POST /api/reminders': async req => {
        const { sub, off } = JSON.parse(await body(req, 4e3)), list = reminders(dataDir);
        if (off) { setReminders(dataDir, list.filter(s => s.endpoint !== off)); return { ok: true }; }
        const good = validSub(sub); if (!good) throw new Oops(400, 'This browser cannot be reached, dear.');
        setReminders(dataDir, [...list.filter(s => s.endpoint !== good.endpoint), { ...good, zone: real.timezone }]); return { ok: true };
      },
      'POST /api/my-name': async req => { const { name } = JSON.parse(await body(req, 1e3)), me = who(req), n = nameOf(name); if (!me) throw new Oops(409, 'Only a visitor\'s sweater can be shared.'); if (!n) throw new Oops(400, 'And what do they call you, dear?'); real.update(s => { s.names = Object.fromEntries([...Object.entries(s.names || {}).filter(([k]) => k !== me), [me, n]].slice(-12)); }); return state(); },
      // Hearing test: listens and compares. It never talks to the model or your memory.
      'GET /api/hearing': async () => ({ lines: HEARING }),
      'POST /api/hearing': async req => {
        const want = HEARING[Number(req.headers['x-line'])], type = req.headers['content-type'] || '';
        if (!want || !/^audio\//.test(type)) throw new Oops(400, 'That did not come through.');
        const clip = await body(req, 10e6); spend();
        const h = await listen(cfg, clip, type, []), same = t => key(t).join(' ') === key(want).join(' ');
        return { want, heard: h.text, also: h.also, unsure: h.unsure, right: same(h.text) };
      },
    };

    return { routes, store: () => store, voice: () => voiceOf(real.read()), setZone: z => { real.timezone = practice.timezone = z; } };
  };
  const tale = story(view, sweater), taleJson = JSON.stringify(tale);
  const owner = openHome(cfg.dataDir);

  // Guests need no passcode. Their browser holds a random ticket, and the ticket
  // opens one memory folder. The folder's name is a keyed hash, so it reveals nothing.
  const homes = new Map(), guestDir = path.join(cfg.dataDir, 'guests'), ticketDir = t => path.join(guestDir, mac('guest:' + t).slice(0, 32));
  fs.mkdirSync(guestDir, { recursive: true, mode: 0o700 });
  let arrivals = [];
  const zoneOf = req => { try { const z = String(req.headers['x-tz'] || '').slice(0, 60); return z && new Intl.DateTimeFormat('en', { timeZone: z }) && z; } catch { return ''; } };
  // A key opens somebody else's sweater here. The browser's own sweater is kept, and comes back when you leave.
  const homeDir = (req, t = ticketOf(req)) => t === cookie(req, 'auntie_shared') && fs.existsSync(linkFile(t)) ? path.join(guestDir, fs.readFileSync(linkFile(t), 'utf8')) : ticketDir(t);
  const keys = new Keys(path.join(guestDir, 'keys.json'), mac, n => crypto.randomInt(n)); let tries = [];
  const guestHome = req => {
    const t = ticketOf(req); if (!cfg.guests || !hex32(t)) return null;
    const dir = homeDir(req, t), zone = zoneOf(req); if (!fs.existsSync(dir)) return null;
    const h = homes.get(dir) || openHome(dir, true, zone || cfg.timezone); homes.delete(dir); homes.set(dir, h);
    if (homes.size > 300) homes.delete(homes.keys().next().value);
    if (zone) h.setZone(zone);
    return h;
  };
  const admit = req => {
    if (!cfg.guests) throw new Oops(403, 'Auntie is only seeing family today.');
    const who = visitorIp(req);
    arrivals = arrivals.filter(a => Date.now() - a.at < 36e5);
    if (arrivals.filter(a => a.who === who).length >= 30 || arrivals.length >= 400) throw new Oops(429, 'The house is full, dear. Try again in an hour, or watch the made-up week.');
    const t = crypto.randomBytes(16).toString('hex'); fs.mkdirSync(ticketDir(t), { recursive: true, mode: 0o700 }); arrivals.push({ who, at: Date.now() });
    return t;
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; frame-ancestors 'none'");
    try {
      if (req.method === 'GET' && PAGE[url.pathname]) { const [data, t] = PAGE[url.pathname]; res.setHeader('cache-control', /webp|woff2/.test(t) ? 'public, max-age=86400' : 'no-cache'); return send(res, 200, t, data); }
      if (req.method === 'GET' && url.pathname === '/healthz') return send(res, 200, 'text/plain', `ok ${BUILD}`);
      res.setHeader('cache-control', 'no-store');
      // Blocks other websites from posting on the user's behalf.
      if (req.method === 'POST' && req.headers['x-auntie'] !== '1') throw new Oops(403, 'Forbidden');
      if (req.method === 'POST' && url.pathname === '/api/login') {
        const who = visitorIp(req), friend = same(cookie(req, 'auntie_known'), known);
        fails = fails.filter(f => Date.now() - f.at < 6e5);
        // Each visitor gets 20 tries. The shared cap stops guessing from many addresses.
        if (fails.filter(f => f.who === (friend ? 'friend' : who)).length >= 20 || (!friend && fails.length >= 300)) throw new Oops(429, 'Too many guesses. Wait ten minutes.');
        const { passcode } = JSON.parse(await body(req, 1e3));
        if (!same(String(passcode || ''), cfg.passcode)) { fails.push({ at: Date.now(), who: friend ? 'friend' : who }); throw new Oops(401, "That's not it, dear."); }
        const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        res.setHeader('set-cookie', [`auntie=${session}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure}`, `auntie_known=${known}; HttpOnly; SameSite=Strict; Path=/api/login; Max-Age=31536000${secure}`]);
        return json(res, 200, { ok: true });
      }
      // The made-up week is open to everyone. Only its fixed lines can be spoken here.
      if (req.method === 'GET' && url.pathname === '/story.json') return send(res, 200, 'application/json', taleJson);
      const line = req.method === 'GET' && url.pathname.match(/^\/api\/speech\/story-(\d)\/(\d)$/);
      if (line) {
        const parts = LINES[line[1]] ? pieces(LINES[line[1]]) : [], n = Number(line[2]), voice = owner.voice();
        if (n >= parts.length) throw new Oops(404, 'Not found');
        res.setHeader('x-parts', parts.length);
        return await play(res, parts[n], voice, fixed(`story-${line[1]}-${n}`, parts[n], voice));
      }
      const home = authed(req) ? owner : guestHome(req);
      if (req.method === 'POST' && url.pathname === '/api/guest') {
        if (!home) res.setHeader('set-cookie', `auntie_guest=${admit(req)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/open') {
        const from = visitorIp(req); tries = tries.filter(t => Date.now() - t.at < 6e5);
        if (authed(req)) throw new Oops(409, 'You are in your own house, dear. Try the key in another browser.');
        if (!cfg.guests) throw new Oops(403, 'Auntie is only seeing family today.');
        if (tries.filter(t => t.from === from).length >= 10 || tries.length >= 200) throw new Oops(429, 'Too many keys, dear. Wait ten minutes.');
        const { key: code } = JSON.parse(await body(req, 1e3)), dir = keys.use(String(code || '').slice(0, 20));
        if (!dir || !hex32(dir) || !fs.existsSync(path.join(guestDir, dir))) { tries.push({ from, at: Date.now() }); throw new Oops(404, 'That key does not fit, dear. Keys work once, and only for a day.'); }
        const t = crypto.randomBytes(16).toString('hex'); fs.mkdirSync(path.join(guestDir, 'links'), { recursive: true, mode: 0o700 }); fs.writeFileSync(linkFile(t), dir, { mode: 0o600 });
        res.setHeader('set-cookie', `auntie_shared=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
        return json(res, 200, { ok: true });
      }
      if (home && home !== owner && req.method === 'POST' && url.pathname === '/api/key') return json(res, 200, { key: keys.make(path.basename(homeDir(req))) });
      if (req.method === 'POST' && url.pathname === '/api/leave') { res.setHeader('set-cookie', 'auntie_shared=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return json(res, 200, { ok: true }); }
      if (home === owner && home && req.method === 'GET' && url.pathname === '/api/numbers') { const u = till.read().usage, day = dayIn(cfg.timezone, new Date()); return json(res, 200, { ...numbers(cfg, day), used: u.day === day ? u.count : 0, limit: cfg.guestTotal }); }
      if (!home && req.method === 'GET' && url.pathname === '/api/state') return json(res, 200, { locked: true });
      if (!home) throw new Oops(401, 'Who is it?');
      const gasp = req.method === 'GET' && url.pathname.match(/^\/api\/speech\/(quick-(kept|broken|postponed|thinking|hands|huh|oops|bye)-(\d))\/0$/);
      if (gasp) { if (!QUICK[gasp[2]][gasp[3]]) throw new Oops(404, 'Not found'); return await play(res, QUICK[gasp[2]][gasp[3]], home.voice(), fixed(gasp[1], QUICK[gasp[2]][gasp[3]], home.voice())); }
      const speech = req.method === 'GET' && url.pathname.match(/^\/api\/speech\/([0-9a-f]{8})(?:\/(\d))?$/);
      if (speech) {
        const m = home.store().read().messages.find(m => m.id === speech[1] && m.role === 'auntie');
        if (!m) throw new Oops(404, 'Not found');
        const parts = pieces(m.text), n = Number(speech[2] || 0), voice = m.who === 'marjorie' ? MARJORIE_VOICE(home.voice()) : home.voice();
        if (n >= parts.length) throw new Oops(404, 'Not found');
        if (parts[n + 1]) record(parts[n + 1], voice).catch(() => {});
        res.setHeader('x-parts', parts.length);
        return await play(res, parts[n], voice);
      }
      const sample = req.method === 'GET' && url.pathname.startsWith('/api/voice-sample/') && VOICES.find(v => v.id === url.pathname.slice(18));
      if (sample) return await play(res, SAMPLE, sample.id);
      const piece = req.method === 'GET' && url.pathname.match(/^\/api\/scrap\/([\w-]{1,40})$/);
      if (piece) {
        const row = home.store().read().rows.find(r => r.id === piece[1]);
        if (!row) throw new Oops(404, 'Not found');
        return json(res, 200, scrap(row));
      }
      const route = home.routes[`${req.method} ${url.pathname}`];
      if (!route) throw new Oops(404, 'Not found');
      const out = await route(req, res), st = out?.state || (out?.promises && out);
      if (st && home !== owner) { st.me = who(req); st.visiting = Boolean(cookie(req, 'auntie_shared') && ticketOf(req) === cookie(req, 'auntie_shared')); }
      if (!res.writableEnded) json(res, 200, out);
    } catch (e) {
      if (!e.status && !(e instanceof SyntaxError)) console.error(new Date().toISOString(), e.message);
      const status = e.status || (e instanceof SyntaxError ? 400 : 502);
      if (!res.headersSent) json(res, status, { error: e.status ? e.message : status === 400 ? 'Bad request' : 'I dropped a stitch, dear. Try again in a moment.', ...(e.heard && { heard: e.heard }) });
    }
  });
}
const send = (res, status, type, data) => {
  const small = res.zip && data.length > 2000 && /json|svg|javascript|css|html/.test(type);
  res.writeHead(status, { 'content-type': type, ...(small && { 'content-encoding': 'gzip', vary: 'accept-encoding' }) });
  res.end(small ? gzipSync(data) : data);
};
const json = (res, status, data) => send(res, status, 'application/json', JSON.stringify(data));
async function body(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Oops(413, 'Too long, dear. Keep it short.'); parts.push(c); }
  return Buffer.concat(parts);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--build') console.log(BUILD);
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cfg = loadConfig();
  createServer(cfg).listen(cfg.port, '0.0.0.0', () => console.log(`Auntie Tinsel is up on port ${cfg.port}${cfg.mock ? ' (mock mode)' : ''}`));
}
