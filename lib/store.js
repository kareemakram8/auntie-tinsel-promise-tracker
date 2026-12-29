import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const EMPTY = () => ({ version: 1, dayOffset: 0, promises: [], facts: [], rows: [], messages: [], usage: { day: '', count: 0 } });
const id = () => crypto.randomBytes(4).toString('hex');

// One JSON file on the Sprite's durable disk. Every change re-reads, edits and
// atomically replaces it in one synchronous step, so the web server and the
// scheduled nag can both use it.
export class Store {
  constructor(dir, timezone = 'UTC') {
    this.file = path.join(dir, 'memory.json');
    this.timezone = timezone;
  }
  read() {
    if (!fs.existsSync(this.file)) return EMPTY();
    return { ...EMPTY(), ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
  }
  update(fn) {
    const s = this.read();
    const out = fn(s);
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
    return out;
  }
  reset() { fs.rmSync(this.file, { force: true }); }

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

  // The model only proposes. This decides what is allowed to change.
  apply(actions) {
    const done = [];
    this.update(s => {
      const today = this.today(s);
      const open = pid => s.promises.find(p => p.id === pid && p.status === 'open');
      const row = (kind, p, note = '') => s.rows.push({ id: id(), kind, text: p.text, note, day: today, seed: crypto.randomInt(1e9) });
      for (const a of (Array.isArray(actions) ? actions : []).slice(0, 8)) {
        if (!a || typeof a !== 'object') continue;
        const text = clean(a.text, 140), excuse = clean(a.excuse, 200);
        if (a.type === 'add_promise' && text) {
          const same = s.promises.some(p => p.status === 'open' && p.text.toLowerCase() === text.toLowerCase());
          if (same || s.promises.filter(p => p.status === 'open').length >= 50) continue;
          const p = { id: id(), text, due: validDay(a.due) && a.due >= today ? a.due : today, status: 'open', made: today, excuses: [], nagged: '' };
          s.promises.push(p); done.push({ type: 'added', text, due: p.due });
        } else if (a.type === 'resolve' && open(a.id) && ['kept', 'broken'].includes(a.outcome)) {
          const p = open(a.id);
          p.status = a.outcome; p.closed = today;
          if (excuse) p.excuses.push({ day: today, text: excuse });
          row(a.outcome, p, excuse); done.push({ type: a.outcome, text: p.text });
        } else if (a.type === 'reschedule' && open(a.id) && validDay(a.due) && a.due > today) {
          const p = open(a.id);
          p.due = a.due; p.nagged = '';
          p.excuses.push({ day: today, text: excuse || 'no excuse given' });
          row('excuse', p, excuse); done.push({ type: 'postponed', text: p.text, due: a.due });
        } else if (a.type === 'remember' && text && !s.facts.includes(text)) {
          s.facts.push(text); s.facts = s.facts.slice(-60);
        }
      }
    });
    return done;
  }

  // Promises due by today that she has not yet raised today.
  dueForNag() {
    const s = this.read(), today = this.today(s);
    return s.promises.filter(p => p.status === 'open' && p.due <= today && p.nagged !== today);
  }
  markNagged(ids) {
    this.update(s => { const t = this.today(s); s.promises.forEach(p => { if (ids.includes(p.id)) p.nagged = t; }); });
  }
}

export const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export function dayIn(tz, d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
export function validDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
}
