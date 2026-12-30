import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NAMES } from './motifs.js';
import { key } from './voice.js';
import { classify, completes, named } from './checkin.js';

// Each sweater has five rows, one promise each. A sixth promise starts a new
// sweater; finished ones are kept.
export const SLOTS = 5;
export function placeFor(rows) {
  const n = Math.max(0, ...rows.map(r => r.sweater ?? 0)), taken = new Set(rows.filter(r => (r.sweater ?? 0) === n).map(r => r.slot));
  for (let slot = 0; slot < SLOTS; slot++) if (!taken.has(slot)) return { sweater: n, slot };
  return { sweater: n + 1, slot: 0 };
}
const EMPTY = () => ({ version: 3, dayOffset: 0, promises: [], facts: [], rows: [], messages: [], usage: { day: '', count: 0 } });
// Promises that come round again.
export const EVERY = ['daily', 'weekdays', 'weekly'];
const plusDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), weekend = d => [0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay());
export function nextDue(every, due, today) {
  let d = due, n = 0;
  do { d = plusDays(d, every === 'weekly' ? 7 : 1); } while ((d <= today || (every === 'weekdays' && weekend(d))) && ++n < 4000);
  return d;
}
// "every Monday", "every day": worked out from their own words, not by the model.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const EVERYTHING = /\s*,?\b(?:every (?:single )?(day|morning|evening|night|weekday|week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?|daily|weekly|each (day|week))\b/i;
export function everyIn(words, today) {
  const m = words.toLowerCase().match(EVERYTHING); if (!m || /\b(didn't|did not|never|used to|missed|skipped)\b/i.test(words)) return null;
  const k = m[1] || m[2] || (/daily/.test(m[0]) ? 'day' : 'week'), n = DAYS.indexOf(k);
  if (n >= 0) return { every: 'weekly', due: plusDays(today, (n - new Date(today + 'T12:00:00Z').getUTCDay() + 7) % 7) };
  return { every: k === 'week' ? 'weekly' : k === 'weekday' ? 'weekdays' : 'daily', due: '' };
}
const id = () => crypto.randomBytes(4).toString('hex');
const hash = v => crypto.createHash('sha256').update(v).digest();

// The one sweater row that belongs to a promise. Its id and pattern come from
// the promise id, so making it twice gives the same row.
const rowFor = p => ({ id: hash('row:' + p.id).toString('hex').slice(0, 8), promise: p.id, kind: 'pending', text: p.text, note: '', day: p.made, seed: hash('seed:' + p.id).readUInt32BE(0) % 1e9, comment: '', picture: p.picture || '' });

// Version 1 made a row only when a promise ended or slipped. Keep every one of
// those rows, tie it to its promise, and give open promises the row they lack.
export function upgrade(old) {
  const s = { ...EMPTY(), ...structuredClone(old) }, from = old.version || 1;
  if (from >= 3 && s.rows.every(r => r.slot >= 0)) return s;
  s.version = 3;
  if (from < 2) {
    const taken = new Set();
    for (const p of s.promises) {
      p.firstDue ??= ''; p.slips ??= p.excuses.filter(e => e.day !== p.closed).length;
      const want = p.status === 'open' ? ['excuse'] : [p.status];
      const row = s.rows.findLast(r => !taken.has(r.id) && want.includes(r.kind) && r.text === p.text);
      if (row) { row.promise = p.id; taken.add(row.id); } else if (p.status === 'open') { const r = rowFor(p); s.rows.push(r); taken.add(r.id); }
    }
    for (const r of s.rows) r.comment ??= '';
  }
  // Version 3 gives every row a fixed place, five to a sweater, in the order they were made.
  s.rows.forEach((r, i) => { r.sweater = Math.floor(i / SLOTS); r.slot = i % SLOTS; });
  return s;
}

// One JSON file on the Sprite's durable disk. Every change re-reads, edits and
// atomically replaces it in one synchronous step, so the web server and the
// scheduled nag can both use it.
export class Store {
  constructor(dir, timezone = 'UTC') {
    this.file = path.join(dir, 'memory.json');
    this.backup = v => path.join(dir, `memory.v${v}-backup.json`);
    this.previous = path.join(dir, 'memory.previous.json');   // the last good copy, in case the file is ever damaged
    this.timezone = timezone;
  }
  read() {
    if (!fs.existsSync(this.file)) return EMPTY();
    try { return upgrade(JSON.parse(fs.readFileSync(this.file, 'utf8'))); } catch (e) {
      if (!(e instanceof SyntaxError) || !fs.existsSync(this.previous)) throw e;
      return upgrade(JSON.parse(fs.readFileSync(this.previous, 'utf8')));
    }
  }
  update(fn) { return this.locked(() => {
    if (fs.existsSync(this.file)) {
      let v = 0; try { v = JSON.parse(fs.readFileSync(this.file, 'utf8')).version || 1; } catch {}
      if (v && v < 3 && !fs.existsSync(this.backup(v))) fs.copyFileSync(this.file, this.backup(v));
      if (!v) fs.copyFileSync(this.file, this.file.replace(/json$/, `damaged-${Date.now()}.json`));
    }
    const s = this.read();
    const out = fn(s);
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
    fs.copyFileSync(this.file, this.previous);
    return out;
  }); }
  // The web server and the scheduled check-in are separate processes.
  locked(fn) {
    const lock = this.file + '.lock';
    for (let i = 0; ; i++) {
      try { fs.closeSync(fs.openSync(lock, 'wx')); break; } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        try { if (Date.now() - fs.statSync(lock).mtimeMs > 5000) fs.rmSync(lock, { force: true }); } catch {}
        if (i > 600) throw new Error('memory is busy');
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    try { return fn(); } finally { fs.rmSync(lock, { force: true }); }
  }
  // "Start over" means everything, including the copy kept from an upgrade.
  reset() { const dir = path.dirname(this.file); if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (/^memory\.(json|previous\.json|v\d-backup\.json|damaged-\d+\.json)$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); }

  today(s = this.read()) { return dayIn(this.timezone, new Date(Date.now() + s.dayOffset * 864e5)); }

  // Real calendar day: skipping demo days must not reset the spending cap.
  spend(limit) {
    return this.update(s => {
      const day = dayIn(this.timezone, new Date());
      if (s.usage.day !== day) s.usage = { day, count: 0 };
      if (s.usage.count >= limit) return false;
      s.usage.count++;
      return true;
    });
  }

  say(role, text, extra = {}) {
    return this.update(s => {
      const m = { id: id(), role, text, day: this.today(s), ...extra };
      s.messages.push(m);
      s.messages = s.messages.slice(-200);
      return m;
    });
  }

  // The model only proposes. This decides what is allowed to change, and
  // reports back exactly what did.
  // `words` is what they actually said. The model may only edit or move an
  // existing promise when their words point at it; otherwise it is a new one.
  apply(actions, words = null, said = '') {
    const done = [];
    this.update(s => {
      const guesses = words === null || !Array.isArray(actions) ? 0 : actions.filter(a => a?.type === 'resolve' && a.outcome === 'kept').filter(a => { const p = s.promises.find(p => p.id === a.id && p.status === 'open'); return p && !named(words, p); }).length;
      const settles = (Array.isArray(actions) ? actions : []).filter(a => a?.type === 'resolve' || a?.type === 'reschedule').length;
      const today = this.today(s);
      const open = pid => s.promises.find(p => p.id === pid && p.status === 'open');
      const rowOf = p => { let r = s.rows.find(r => r.promise === p.id); if (!r) {
        const at = placeFor(s.rows), mate = s.rows.find(r => r.sweater === at.sweater), style = mate ? mate.style : s.season;   // a sweater keeps the season it was started in
        s.rows.push(r = { ...rowFor(p), ...at, ...(style && { style }) });
      } return r; };
      const log = (type, p, extra = {}) => done.push({ type, promise: p.id, text: p.text, due: p.due, ...extra });
      for (let a of (Array.isArray(actions) ? actions : []).slice(0, 8)) {
        if (!a || typeof a !== 'object') continue;
        if (guesses > 1 && a?.type === 'resolve' && a.outcome === 'kept' && open(a.id) && !named(words, open(a.id))) continue;   // one vague sentence cannot finish several
        if (words !== null) a = backed(a, open(a.id), words, s, today);
        // "Actually, I'll read the book today" is the promise she already has, on a new day they named.
        const same = a.type === 'add_promise' && words !== null && validDay(a.due) && NAMES_A_DAY.test(words) && s.promises.find(p => p.status === 'open' && samePromise(p.text, clean(a.text, 140)));
        if (same && a.due >= today && a.due !== same.due) a = { type: 'reschedule', id: same.id, due: a.due, excuse: a.excuse };
        const text = clean(a.text, 140), excuse = clean(a.excuse, 200), p = open(a.id);
        if (a.type === 'add_promise' && text) {
          const twin = s.promises.find(p => p.status === 'open' && samePromise(p.text, text));
          if (twin) { log('already', twin); continue; }
          if (s.promises.filter(p => p.status === 'open').length >= 50) { done.push({ type: 'full', text }); continue; }
          const due = validDay(a.due) && a.due >= today ? a.due : today;
          const n = { id: id(), text, due, firstDue: due, status: 'open', made: today, excuses: [], slips: 0, nagged: '', nags: 0, picture: NAMES.includes(a.picture) ? a.picture : '' };
          s.promises.push(n); const at = rowOf(n); log('added', n, { sweater: at.sweater, slot: at.slot });
        } else if (a.type === 'resolve' && p && ['kept', 'broken'].includes(a.outcome)) {
          // Repeats and streaks are knitted in, so the sweater can tell the story alone.
          const before = s.promises.filter(q => q !== p && q.status !== 'open'), last = before.sort((x, y) => (x.at || 0) - (y.at || 0));
          let streak = a.outcome === 'kept' ? 1 : 0; if (streak) for (const q of [...last].reverse()) { if (q.status !== 'kept') break; streak++; }
          // How many times she has been here before: the same promise broken, or the same excuse.
          const again = a.outcome !== 'broken' ? 0 : Math.max(before.filter(q => q.status === 'broken' && samePromise(q.text, p.text)).length, excuse ? s.promises.filter(q => q.excuses.some(e => (q !== p || e.day !== today) && sameExcuse(e.text, excuse))).length : 0);
          p.at = Math.max(0, ...s.promises.map(q => q.at || 0)) + 1;
          p.status = a.outcome; p.closed = today;
          if (excuse) p.excuses.push({ day: today, text: excuse });
          checkIn(s, p, a.outcome, excuse || (settles === 1 && a.outcome === 'kept' ? told(words || said, p) : ''), today);
          Object.assign(rowOf(p), { kind: a.outcome, text: p.text, note: excuse, day: today, slips: p.slips || 0, streak, again }); log(a.outcome, p, { streak, again });
          // A repeating promise is cast on again for its next day, on a row of its own.
          if (p.repeat && s.promises.filter(q => q.status === 'open').length < 50) {
            const due = nextDue(p.repeat, p.due, today), n = { id: id(), text: p.text, due, firstDue: due, status: 'open', made: today, excuses: [], slips: 0, nagged: '', nags: 0, picture: p.picture || '', repeat: p.repeat, ...(p.by && { by: p.by }) };
            delete p.repeat; s.promises.push(n); rowOf(n); log('repeats', n);
          }
        } else if (a.type === 'reschedule' && p && validDay(a.due) && a.due >= today && a.due < p.due) {
          p.due = a.due; if (!p.slips) p.firstDue = a.due; p.nagged = ''; log('corrected', p); // sooner is not a postponement
        } else if (a.type === 'reschedule' && p && validDay(a.due) && a.due >= today && a.due > p.due) {
          p.due = a.due; p.nagged = ''; p.slips = (p.slips || 0) + 1;
          p.excuses.push({ day: today, text: excuse || 'no excuse given', slip: true });
          Object.assign(rowOf(p), { kind: 'excuse', note: excuse, day: today, slips: p.slips }); checkIn(s, p, 'postponed', excuse, today); log('postponed', p);
        } else if (a.type === 'correct' && p && (text || validDay(a.due))) {
          // Fixing what she wrote down wrong. Moving a date later is a postponement, not a correction.
          const was = JSON.stringify([p.text, p.due, p.picture]);
          if (text) { p.text = text; if (NAMES.includes(a.picture)) p.picture = a.picture; Object.assign(rowOf(p), { text, picture: p.picture || '' }); }
          if (validDay(a.due) && a.due >= today && (a.due < p.due || p.made === today)) { p.due = a.due; if (!p.slips) p.firstDue = a.due; }
          if (JSON.stringify([p.text, p.due, p.picture]) !== was) log('corrected', p);
        } else if (a.type === 'forget' && p) {
          s.promises = s.promises.filter(q => q !== p); s.rows = s.rows.filter(r => r.promise !== p.id); if (s.checkins) s.checkins = s.checkins.filter(c => c.promise !== p.id); log('forgotten', p);
        } else if (a.type === 'remember' && text && !s.facts.includes(text)) {
          s.facts.push(text); s.facts = s.facts.slice(-60);
        }
      }
    });
    return done;
  }

  // Nearly done: worth remembering, but nothing is settled.
  nearly(pid, words) { return this.update(s => { const p = s.promises.find(p => p.id === pid && p.status === 'open'); return p ? checkIn(s, p, 'almost', clean(words, 240), this.today(s)) : null; }); }
  // She has asked one thing about a promise they kept. Only their very next words can answer it.
  ask(pid, question) { return this.update(s => { const c = lastFor(s, pid, 'kept'); if (!c || c.question) return null; c.question = clean(question, 200); s.asking = { checkin: c.id, promise: pid, day: this.today(s) }; return c; }); }
  asking(s = this.read()) { const c = s.asking && (s.checkins || []).find(c => c.id === s.asking.checkin), p = c && s.promises.find(p => p.id === c.promise); return p?.status === 'kept' && s.asking.day === this.today(s) ? { ...c, text: p.text } : null; }
  answer(words) { return this.update(s => { const c = s.asking && (s.checkins || []).find(c => c.id === s.asking.checkin); delete s.asking; if (c && words) c.answer = words; return c || null; }); }
  // "Actually, I didn't." The row turns, and the record keeps both what they said first and what they said next.
  confess(pid, excuse = '') {
    return this.update(s => {
      const p = s.promises.find(p => p.id === pid && p.status === 'kept'), r = s.rows.find(r => r.promise === pid); if (!p || !r) return null;
      const today = this.today(s), was = lastFor(s, pid, 'kept'), again = s.promises.filter(q => q !== p && q.status === 'broken' && samePromise(q.text, p.text)).length;
      p.status = 'broken'; p.closed = today; if (excuse) p.excuses.push({ day: today, text: excuse }); if (was) was.replaced = true; delete s.asking;
      Object.assign(r, { kind: 'broken', note: excuse, day: today, streak: 0, again }); checkIn(s, p, 'broken', excuse, today);
      return [{ type: 'broken', promise: p.id, text: p.text, due: p.due, streak: 0, again }];
    });
  }

  // How often a promise comes round, chosen with a button or said out loud.
  setRepeat(pid, every, due = '') {
    return this.update(s => {
      const p = s.promises.find(p => p.id === pid && p.status === 'open'); if (!p) return null;
      if (EVERY.includes(every)) p.repeat = every; else delete p.repeat;
      if (due && validDay(due) && p.made === this.today(s)) { p.due = due; if (!p.slips) p.firstDue = due; }
      const short = p.text.replace(EVERYTHING, '').trim(); if (p.repeat && short && short !== p.text) { p.text = short; s.rows.forEach(r => { if (r.promise === p.id) r.text = short; }); }
      return { ...p };
    });
  }
  // On a shared sweater, whose promise it is.
  sign(ids, who) { if (who && ids.length) this.update(s => { for (const p of s.promises) if (ids.includes(p.id) && !p.by) p.by = who; }); }

  // Keep what she said when a row changed, for the row's story.
  comment(changes, text) {
    const ids = changes.filter(c => ['added', 'kept', 'broken', 'postponed'].includes(c.type)).map(c => c.promise);
    if (ids.length) this.update(s => s.rows.forEach(r => { if (ids.includes(r.promise)) r.comment = text; }));
  }

  dueForNag(s = this.read()) {
    const today = this.today(s);
    return s.promises.filter(p => p.status === 'open' && p.due <= today && p.nagged !== today);
  }
  // Claim them before calling, so two check-ins at once cannot both call.
  claimNag() {
    return this.update(s => { const due = this.dueForNag(s), t = this.today(s); return due.map(p => { const was = p.nagged; p.nagged = t; p.nags = (p.nags || 0) + 1; return { id: p.id, text: p.text, was, times: p.nags }; }); });
  }
  unclaimNag(claims) {
    this.update(s => claims.forEach(c => { const p = s.promises.find(p => p.id === c.id); if (p) { p.nagged = c.was; p.nags--; } }));
  }

  // What she could notice about someone, worked out from records alone.
  patterns(s = this.read()) {
    const done = s.promises.filter(p => p.status !== 'open'), out = [];
    const last = done.at(-1)?.status; let run = 0;
    for (const p of [...done].reverse()) { if (p.status !== last) break; run++; }
    if (run > 1) out.push(`Last ${run} results in a row: ${last}`);
    for (const p of s.promises.filter(p => p.status === 'open')) {
      const before = done.filter(q => samePromise(q.text, p.text)), n = k => before.filter(q => q.status === k).length;
      const said = [...before, p].flatMap(q => q.excuses.map(e => e.text)).filter(e => e !== 'no excuse given').slice(-4);
      if (before.length) out.push(`"${p.text}" was promised before: ${n('kept')} kept, ${n('broken')} broken`);
      if (said.length) out.push(`Every excuse so far for "${p.text}", oldest first: ${said.map(e => `"${e}"`).join(', ')}`);
      if (p.slips > 1) out.push(`"${p.text}" has been postponed ${p.slips} times`);
      if (p.nags > 1) out.push(`She has asked about "${p.text}" ${p.nags} times`);
    }
    const seen = new Map();
    for (const e of s.promises.flatMap(p => p.excuses)) if (e.text !== 'no excuse given') { const k = [...seen.keys()].find(k => sameExcuse(k, e.text)) || e.text; seen.set(k, { text: k, n: (seen.get(k)?.n || 0) + 1 }); }
    for (const e of seen.values()) if (e.n > 1) out.push(`Excuse used ${e.n} times: "${e.text}"`);
    return out.slice(0, 8);
  }

  // The last seven days, counted from stored records only.
  week(s = this.read()) {
    const today = this.today(s), from = new Date(Date.parse(today) - 6 * 864e5).toISOString().slice(0, 10);
    const inWeek = d => d >= from && d <= today;
    const closed = kind => s.promises.filter(p => p.status === kind && inWeek(p.closed)).map(p => p.text);
    const excuses = s.promises.flatMap(p => p.excuses.filter(e => inWeek(e.day) && e.text !== 'no excuse given').map(e => ({ promise: p.text, excuse: e.text })));
    const slips = s.promises.flatMap(p => p.excuses.filter(e => inWeek(e.day) && (e.slip || (e.slip === undefined && e.day !== p.closed))).map(() => p.text));
    return { from, to: today, kept: closed('kept'), broken: closed('broken'), postponed: slips, waiting: s.promises.filter(p => p.status === 'open').map(p => p.text), excuses: excuses.slice(-6) };
  }
}

// "too windy" and "It was too windy again" are the same excuse.
export function sameExcuse(a, b) {
  const [x, y] = [key(a), key(b)].map(k => [...new Set(k.filter(w => w !== 'again' && w !== 'because'))]).sort((p, q) => p.length - q.length);
  return x.length > 0 && a !== 'no excuse given' && x.every(w => y.includes(w)) && x.length * 2 >= y.length;
}
// The model sometimes files a brand new promise as an edit of the last one. That
// would wipe out a promise, so an edit needs evidence in the words themselves.
const FIXING = /\b(wrong|mistake|misheard|correct\w*|meant|mean|actually|instead of|change|fix|not what i|i said|didn't say|never said|should be|typo)\b|^(no|nope|wait|sorry)\b/i;
const PLEDGE = /\b(i will|i'll|i am going to|i'm going to|i'm gonna|i promise|i have to|i need to|i must|i want to|let me|remind me)\b/i;
const EXTRA = /\b(also|another|as well|new (promise|task|one)|add)\b/i;
const NAMES_A_DAY = /\b(today|tonight|tomorrow|(mon|tues|wednes|thurs|fri|satur|sun)day|weekend|next week|this (morning|afternoon|evening)|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}(st|nd|rd|th))\b/i;
// Taking a promise off the list, or closing it, needs a reason in their words too.
const DENY = /\b(never|not|no|misheard|wrong|mistake|remove|delete|forget|cancel|scratch|erase|off (the|my|your) list)\b|n't\b/i;
const REPORT = /\b(did|done|have|has|had|was|were|went|ran|read|made|got|took|kept|broke|forgot|never|not|no|yes|yep|finally|finished|already|just|too|\w+ed)\b|n't\b|'ve\b/i;
function backed(a, p, words, s, today) {
  const said = words.replace(/[\u2018\u2019]/g, "'");
  if (p && a.type === 'forget' && !DENY.test(said)) return {};
  if (p && a.type === 'resolve' && a.outcome === 'kept' && !completes(said, p, s, today)) return {};      // only their own words can finish a promise
  if (p && a.type === 'resolve' && PLEDGE.test(said) && !REPORT.test(said)) return {};
  return asNew(a, p, said);
}
function asNew(a, p, said) {
  if (!p || !['correct', 'reschedule'].includes(a.type)) return a;
  const mentions = key(p.text).some(w => key(said).includes(w));
  const other = clean(a.text, 140) && !samePromise(a.text, p.text);
  if (a.type === 'correct' && FIXING.test(said) && !(other && !mentions && EXTRA.test(said))) return a;
  if (a.type === 'reschedule' && (mentions || !other || !PLEDGE.test(said))) return a;
  return other ? { type: 'add_promise', text: a.text, due: a.due, picture: a.picture } : a;
}

// One line in the check-in book. Everything here is their word for it.
const lastFor = (s, pid, outcome) => (s.checkins || []).findLast(c => c.promise === pid && c.outcome === outcome && !c.replaced);
function checkIn(s, p, outcome, said, day) {
  const c = { id: id(), promise: p.id, outcome, said: said || '', at: new Date().toISOString(), day, verified: classify() };
  s.checkins = [...(s.checkins || []), c].slice(-400); return c;
}
// "I did it: run." says nothing new. "I called him, we talked for an hour" does.
function told(words, p) {
  const w = clean(words, 240), extra = key(w).filter(k => !key(p.text).includes(k) && !['did', 'done', 'finished', 'yes', 'auntie', 'today', 'just', 'finally', 'completed', 'went', 'called', 'managed'].includes(k));
  return extra.length > 1 ? w : '';
}

// "do a run" is "go for a run". "read" is not "read the report", nor is a call to your brother one to your mother.
export function samePromise(a, b) {
  const [x, y] = [a, b].map(t => [...new Set(key(t).filter(w => !['go', 'do', 'get', 'have', 'take', 'today', 'tomorrow', 'tonight'].includes(w)))].sort().join(' '));
  return plain(a) === plain(b) || (x !== '' && x === y);
}
const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
export const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export function dayIn(tz, d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
export function validDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
}
