import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const EMPTY = () => ({ version: 2, dayOffset: 0, promises: [], facts: [], rows: [], messages: [], usage: { day: '', count: 0 } });
const id = () => crypto.randomBytes(4).toString('hex');
const hash = v => crypto.createHash('sha256').update(v).digest();

// The one sweater row that belongs to a promise. Its id and pattern come from
// the promise id, so making it twice gives the same row.
const rowFor = p => ({ id: hash('row:' + p.id).toString('hex').slice(0, 8), promise: p.id, kind: 'pending', text: p.text, note: '', day: p.made, seed: hash('seed:' + p.id).readUInt32BE(0) % 1e9, comment: '' });

// Version 1 made a row only when a promise ended or slipped. Keep every one of
// those rows, tie it to its promise, and give open promises the row they lack.
export function upgrade(old) {
  const s = { ...EMPTY(), ...structuredClone(old) };
  if (old.version >= 2) return s;
  s.version = 2;
  const taken = new Set();
  for (const p of s.promises) {
    p.firstDue ??= ''; p.slips ??= p.excuses.filter(e => e.day !== p.closed).length;
    const want = p.status === 'open' ? ['excuse'] : [p.status];
    const row = s.rows.findLast(r => !taken.has(r.id) && want.includes(r.kind) && r.text === p.text);
    if (row) { row.promise = p.id; taken.add(row.id); } else if (p.status === 'open') { const r = rowFor(p); s.rows.push(r); taken.add(r.id); }
  }
  for (const r of s.rows) r.comment ??= '';
  return s;
}

// One JSON file on the Sprite's durable disk. Every change re-reads, edits and
// atomically replaces it in one synchronous step, so the web server and the
// scheduled nag can both use it.
export class Store {
  constructor(dir, timezone = 'UTC') {
    this.file = path.join(dir, 'memory.json');
    this.backup = path.join(dir, 'memory.v1-backup.json');
    this.timezone = timezone;
  }
  read() {
    if (!fs.existsSync(this.file)) return EMPTY();
    return upgrade(JSON.parse(fs.readFileSync(this.file, 'utf8')));
  }
  update(fn) { return this.locked(() => {
    if (fs.existsSync(this.file) && !fs.existsSync(this.backup) && !(JSON.parse(fs.readFileSync(this.file, 'utf8')).version >= 2)) fs.copyFileSync(this.file, this.backup);
    const s = this.read();
    const out = fn(s);
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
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
  reset() { for (const f of [this.file, this.backup]) fs.rmSync(f, { force: true }); }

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
  apply(actions) {
    const done = [];
    this.update(s => {
      const today = this.today(s);
      const open = pid => s.promises.find(p => p.id === pid && p.status === 'open');
      const rowOf = p => { let r = s.rows.find(r => r.promise === p.id); if (!r) s.rows.push(r = rowFor(p)); return r; };
      const log = (type, p, extra = {}) => done.push({ type, promise: p.id, text: p.text, due: p.due, ...extra });
      for (const a of (Array.isArray(actions) ? actions : []).slice(0, 8)) {
        if (!a || typeof a !== 'object') continue;
        const text = clean(a.text, 140), excuse = clean(a.excuse, 200), p = open(a.id);
        if (a.type === 'add_promise' && text) {
          const twin = s.promises.find(p => p.status === 'open' && plain(p.text) === plain(text));
          if (twin) { log('already', twin); continue; }
          if (s.promises.filter(p => p.status === 'open').length >= 50) { done.push({ type: 'full', text }); continue; }
          const due = validDay(a.due) && a.due >= today ? a.due : today;
          const n = { id: id(), text, due, firstDue: due, status: 'open', made: today, excuses: [], slips: 0, nagged: '' };
          s.promises.push(n); rowOf(n); log('added', n);
        } else if (a.type === 'resolve' && p && ['kept', 'broken'].includes(a.outcome)) {
          p.status = a.outcome; p.closed = today;
          if (excuse) p.excuses.push({ day: today, text: excuse });
          Object.assign(rowOf(p), { kind: a.outcome, text: p.text, note: excuse, day: today, slips: p.slips || 0 }); log(a.outcome, p);
        } else if (a.type === 'reschedule' && p && validDay(a.due) && a.due > today && a.due !== p.due) {
          p.due = a.due; p.nagged = ''; p.slips = (p.slips || 0) + 1;
          p.excuses.push({ day: today, text: excuse || 'no excuse given', slip: true });
          Object.assign(rowOf(p), { kind: 'excuse', note: excuse, day: today, slips: p.slips }); log('postponed', p);
        } else if (a.type === 'correct' && p && (text || validDay(a.due))) {
          // Fixing what she wrote down wrong. Moving a date later is a postponement, not a correction.
          if (text) { p.text = text; rowOf(p).text = text; }
          if (validDay(a.due) && a.due >= today && (a.due < p.due || p.made === today)) { p.due = a.due; if (!p.slips) p.firstDue = a.due; }
          log('corrected', p);
        } else if (a.type === 'forget' && p) {
          s.promises = s.promises.filter(q => q !== p); s.rows = s.rows.filter(r => r.promise !== p.id); log('forgotten', p);
        } else if (a.type === 'remember' && text && !s.facts.includes(text)) {
          s.facts.push(text); s.facts = s.facts.slice(-60);
        }
      }
    });
    return done;
  }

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
    return this.update(s => { const due = this.dueForNag(s), t = this.today(s); return due.map(p => { const was = p.nagged; p.nagged = t; return { id: p.id, text: p.text, was }; }); });
  }
  unclaimNag(claims) {
    this.update(s => claims.forEach(c => { const p = s.promises.find(p => p.id === c.id); if (p) p.nagged = c.was; }));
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

const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
export const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export function dayIn(tz, d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
export function validDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
}
