import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from './store.js';

// A made-up week anyone can watch. The words are fixed, but every promise, row
// and score goes through the same memory and knitting code as a real one.
const STEPS = [
  { label: 'How it works', mood: 'cheerful', say: 'Come in, dear, and watch. I shall show you a week I once knitted.' },
  { label: 'Monday', you: "I'll call my brother and go for a run tomorrow.", mood: 'cheerful', say: 'A phone call and a run, both tomorrow. Two rows on the needles, and I write in pen.', add: [['call my brother', 'phone'], ['go for a run', 'shoe']] },
  { label: 'Tuesday', skip: 1, voicemail: true, mood: 'suspicious', say: "Yoo-hoo, it's your Auntie Tinsel. Did you call your brother? And did you run? My needles are waiting." },
  { label: 'Tuesday', you: 'I called my brother!', mood: 'proud', say: 'You did! Now that deserves a row of little telephones.', end: ['call my brother', 'kept'] },
  { label: 'Tuesday', you: "I didn't go for a run. It was too windy.", mood: 'scandalized', say: 'Too windy? Right. Fetch me the neon yarn, and the googly eyes.', end: ['go for a run', 'broken', 'It was too windy'] },
  { label: 'Thursday', skip: 2, you: "I'll go for a run today. I promise.", mood: 'smug', say: 'Lovely. And has anyone told the wind?', add: [['go for a run', 'shoe', 0]] },
  { label: 'Thursday night', you: "I didn't go. It was too windy.", mood: 'disappointed', say: 'The wind. Again. Do you know, I believe I can spell that.', end: ['go for a run', 'broken', 'It was too windy'] },
  { label: 'Sunday', skip: 3, mood: 'proud', say: 'One kept, two broken, and a sweater nobody will forget. Here is to second chances, dear. Now, what will you promise me?' },
];
export const LINES = STEPS.map(s => s.say);

export function story(view, draw) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-story-')), st = new Store(dir, 'UTC');
  const shot = () => ({ ...view(st), svg: draw(st.read().rows) });
  try {
    // Start on last week's Monday, so the dates match the labels.
    st.update(m => { m.dayOffset = -((new Date().getUTCDay() + 6) % 7) - 7; });
    const first = shot();
    return { first, steps: STEPS.map((s, i) => {
      if (s.skip) st.update(m => { m.dayOffset += s.skip; });
      const day = n => new Date(Date.parse(st.today()) + n * 864e5).toISOString().slice(0, 10);
      const acts = (s.add || []).map(([text, picture, n = 1]) => ({ type: 'add_promise', text, picture, due: day(n) }));
      if (s.end) acts.push({ type: 'resolve', id: st.read().promises.find(p => p.text === s.end[0] && p.status === 'open').id, outcome: s.end[1], excuse: s.end[2] || '' });
      const changes = st.apply(acts); st.comment(changes, s.say);
      return { label: s.label, you: s.you || '', voicemail: Boolean(s.voicemail), message: { id: `story-${i}`, role: 'auntie', text: s.say, mood: s.mood }, changes, state: shot() };
    }) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
