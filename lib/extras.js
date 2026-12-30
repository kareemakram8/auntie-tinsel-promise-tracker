// Things she says without the AI: check-ins for visitors, Marjorie's opinions and the
// Christmas letter. Every number and quote comes from the records.
import fs from 'node:fs';
import path from 'node:path';
import { clean, sameExcuse, samePromise } from './store.js';
import { tender } from './auntie.js';
import { ugliness, wardrobe } from './sweater.js';
import { reminders, remind } from './push.js';
import { Store } from './store.js';

const real = e => e.text && e.text !== 'no excuse given';
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// A voicemail for a visitor who asked to be reminded. No AI, so it costs nothing until it is played.
export function plainNag(store) {
  const due = store.claimNag(); if (!due.length) return null;
  const s = store.read(), first = due[0], p = s.promises.find(p => p.id === first.id), soft = tender(first.text);
  const old = s.promises.filter(q => q === p || samePromise(q.text, first.text)).flatMap(q => q.excuses).filter(e => real(e) && !tender(e.text)).at(-1)?.text;
  const rest = due.length > 1 ? ` And there ${due.length === 2 ? 'is one more promise' : `are ${due.length - 1} more promises`} after that.` : '';
  const text = soft ? `Hello dear, it's your auntie. I am only checking on you. No hurry at all.` : [
    `It's your auntie, dear. You promised to ${first.text}. Did you, or shall I fetch the neon yarn?`,
    `Hello, it's me, and I have my notebook open. It says "${first.text}". It does not say "done". Explain.`,
    `Auntie here. I was knitting peacefully when I remembered you were going to ${first.text}. Well?`,
  ][(first.times - 1) % 3] + (old ? ` And please, not "${old.replace(/[.!?]+$/, '')}" again.` : '') + rest;
  return store.say('auntie', text, { mood: soft ? 'gentle' : 'suspicious', voicemail: true, unread: true });
}

// Everyone who switched reminders on: leave the voicemail, then tap them on the shoulder.
export async function checkOnGuests(cfg, id, send) {
  const root = path.join(cfg.dataDir, 'guests'), out = { asked: 0, sent: 0 };
  if (!fs.existsSync(root)) return out;
  for (const name of fs.readdirSync(root).filter(n => /^[0-9a-f]{32}$/.test(n))) {
    const dir = path.join(root, name), subs = reminders(dir); if (!subs.length) continue;
    try { if (plainNag(new Store(dir, subs.at(-1).zone || cfg.timezone))) { out.asked++; out.sent += await remind(dir, id, send); } } catch (e) { console.error(`One visitor was skipped: ${e.message}`); }
  }
  return out;
}

// Marjorie has seen it all and approves of nothing, except you, on Thursdays.
const MARJORIE = {
  kept: ['Kept it, did you? I said to Auntie, that one has backbone. I also said it about my cat.', 'Very nice. I would have used a better wool, but the promise itself was lovely.', 'Well done, pet. Do not let her put a pom-pom on it.'],
  broken: ['Oh, leave them alone, Tinsel. I once promised to take up jogging. That was in 1974.', 'I have seen worse. I have knitted worse. I am wearing worse.', 'Never mind, pet. Neon suits you. It suits nobody else, but it suits you.'],
  excuse: ['Later is a perfectly good day. I have had several of them.', 'Moved it, have you? My roof has been "next week" since the spring.'],
  none: ['Marjorie speaking. Nothing to report? Then we shall have another sherry and wait.'],
  many: ['That is a great deal of neon, pet. I had to put my sunglasses on, and I am in the next village.'],
  good: ['I do not trust anyone this reliable. What are you hiding?'],
  sad: ['Never mind the knitting, pet. You look after yourself today.'],
};
export function marjorie(store) {
  const s = store.read(), done = s.promises.filter(p => p.status !== 'open').sort((a, b) => (a.at || 0) - (b.at || 0)), last = done.at(-1), row = s.rows.filter(r => r.kind !== 'pending').at(-1), n = s.messages.length;
  const sad = last && (tender(last.text) || last.excuses.some(e => tender(e.text)));
  const kind = sad ? 'sad' : !last && !row ? 'none' : done.length >= 5 && ugliness(s.rows) >= 70 && n % 2 ? 'many' : done.length >= 5 && ugliness(s.rows) <= 10 && n % 2 ? 'good' : last ? last.status : 'excuse';
  return store.say('auntie', pick(MARJORIE[kind], n), { mood: 'smug', who: 'marjorie' });
}

// The whole story so far, as the letter that goes in with the Christmas cards.
export function letter(store) {
  const s = store.read(), by = k => s.promises.filter(p => p.status === k), kept = by('kept'), broken = by('broken'), done = kept.length + broken.length;
  if (!done) return null;
  const said = s.promises.flatMap(p => p.excuses).filter(e => real(e) && !tender(e.text)), counts = [];
  for (const e of said) { const c = counts.find(c => sameExcuse(c.text, e.text)); c ? c.n++ : counts.push({ text: e.text.replace(/[.!?]+$/, ''), n: 1 }); }
  const top = counts.sort((a, b) => b.n - a.n)[0], sweaters = wardrobe(s.rows), full = sweaters.filter(w => w.done), ugly = ugliness(s.rows);
  const quiet = p => !tender(p.text), best = kept.filter(quiet).at(-1), worst = broken.filter(quiet).at(-1), slips = s.promises.reduce((n, p) => n + (p.slips || 0), 0);
  const parts = ['Dear everyone,', `What a time we have had. My favourite rascal made ${some(s.promises.length, 'promise')}, and I wrote down every one.`,
    kept.length ? `${kept.length === 1 ? 'One was' : `${kept.length} were`} kept${best ? `${kept.length === 1 ? ':' : ', including'} "${best.text}". I wept into my sherry` : ''}.` : 'None were kept, but we do not give up on people in this family.',
    broken.length ? `${broken.length === 1 ? 'One was' : `${broken.length} were`} broken${worst ? `, and I shall say only this: "${worst.text}"` : ''}.` : 'Not one was broken. I have checked twice, and I remain suspicious.',
    ...(slips ? [`There were ${some(slips, 'postponement')}. I have the loose threads to prove it.`] : []),
    ...(top ? [`The finest excuse was "${top.text}"${top.n > 1 ? `, which I heard ${times(top.n)}` : ''}.`] : []),
    `I have knitted ${full.length ? `${some(full.length, 'whole sweater')}${full.at(-1).title ? `, the latest named "${full.at(-1).title}"` : ''}` : 'most of a sweater'}, and all together it is ${ugly} percent ugly.`,
    ugly >= 50 ? 'I have never been prouder.' : 'I expect better, and by better I mean worse.', 'Merry Christmas from me, and from Marjorie, who was not asked.', 'Your Auntie Tinsel'];
  return { parts, text: parts.join(' ') };
}

// What a shared sweater says about its people: counts only.
export function familyTable(s) {
  const names = s.names || {}, out = new Map();
  for (const p of s.promises) { const k = p.by && names[p.by] ? names[p.by] : 'Somebody'; const r = out.get(k) || { name: k, kept: 0, broken: 0, open: 0 }; r[p.status]++; out.set(k, r); }
  return [...out.values()];
}

// For the owner: how busy she is. Counts only, never a word anyone said.
export function numbers(cfg, today) {
  const root = path.join(cfg.dataDir, 'guests'), n = { visitors: 0, withPromises: 0, todayVisitors: 0, promises: 0, kept: 0, broken: 0, open: 0, finished: 0, reminders: 0, shared: 0 };
  const names = fs.existsSync(root) ? fs.readdirSync(root).filter(d => /^[0-9a-f]{32}$/.test(d)) : [];
  n.visitors = names.length;
  for (const d of names.slice(0, 5000)) {
    try {
      const f = path.join(root, d, 'memory.json'); if (reminders(path.join(root, d)).length) n.reminders++; if (!fs.existsSync(f)) continue;
      const s = JSON.parse(fs.readFileSync(f, 'utf8')); if (s.promises.length) n.withPromises++; if (s.usage?.day === today) n.todayVisitors++;
      n.promises += s.promises.length; for (const p of s.promises) n[p.status]++; n.finished += wardrobe(s.rows).filter(w => w.done).length; if (Object.keys(s.names || {}).length > 1) n.shared++;
    } catch {}
  }
  return n;
}

// Keys to a sweater: eight letters and numbers, one use, one day.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export class Keys {
  constructor(file, mac, random) { this.file = file; this.mac = mac; this.random = random; }
  all() { let k = {}; try { k = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch {} return Object.fromEntries(Object.entries(k).filter(([, v]) => v.until > Date.now())); }
  save(k) { const tmp = `${this.file}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(k), { mode: 0o600 }); fs.renameSync(tmp, this.file); }
  name(code) { return this.mac('key:' + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')).slice(0, 32); }
  make(home) {
    const code = Array.from({ length: 8 }, () => ABC[this.random(ABC.length)]).join(''), k = this.all(), mine = Object.entries(k).filter(([, v]) => v.home === home);
    for (const [old] of mine.slice(0, Math.max(0, mine.length - 4))) delete k[old];      // five unused keys at most
    k[this.name(code)] = { home, until: Date.now() + 864e5 }; this.save(k); return `${code.slice(0, 4)}-${code.slice(4)}`;
  }
  use(code) { const k = this.all(), n = this.name(code), hit = k[n]; if (!hit) return null; delete k[n]; this.save(k); return hit.home; }
}
export const nameOf = v => clean(v, 24).replace(/[^\p{L}\p{N} '.-]/gu, '').trim();
