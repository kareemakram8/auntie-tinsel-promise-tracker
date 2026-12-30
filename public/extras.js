// The things in "Settings and extras" that came later. The conversation itself lives in app.js.
import { $, el, api, post, render, say, hush, wake, turn, nice, verdict, now, shown, telling } from './app.js';

const box = $('extra'), body = $('extraBody'), acts = $('extraDo');
const btn = (text, fn, quiet = false) => { const b = el('button', quiet ? 'quiet' : '', text); b.type = 'button'; b.onclick = async () => { $('extraError').textContent = ''; b.disabled = true; try { await fn(b); } catch (e) { $('extraError').textContent = e.message; } finally { b.disabled = false; } }; return b; };
const shut = () => box.close();
function open(title, content, buttons = []) {
  $('extraTitle').textContent = title; $('extraError').textContent = ''; body.replaceChildren(...content); acts.replaceChildren(...buttons, btn('Close', shut, buttons.length > 0));
  if (!box.open) box.showModal(); box.scrollTop = 0;
}
const oops = e => { $('error').textContent = e.message; $('error').scrollIntoView({ block: 'center' }); };
const on = (id, fn) => { $(id).onclick = () => Promise.resolve(fn()).catch(oops); };
box.addEventListener('close', () => { stopFilm(); });

document.addEventListener('auntie:state', ({ detail: s }) => {
  if (telling) return;
  $('shareRow').hidden = $('openRow').hidden = !s.guest; $('leaveRow').hidden = !s.visiting; $('numbersRow').hidden = s.guest;
});

// ---- Marjorie, the letter and the museum
on('marjorie', () => { wake(); return turn(() => post('marjorie'), 'Auntie is ringing Marjorie...', true).then(() => $('auntie').scrollIntoView({ block: 'center' })); });
on('letter', async () => {
  const l = await api('letter'), page = el('div', 'letter'); page.append(...l.parts.map(t => el('p', '', t)));
  open('Her Christmas letter', [page], [btn('Read it to me', async () => { wake(); const r = await post('letter'); await render(r.state); say(r.message); }), btn('Copy it', async b => { try { await navigator.clipboard.writeText(l.parts.join('\n\n')); b.textContent = 'Copied'; } catch { throw new Error('Your browser would not copy it. Select the text instead.'); } }, true)]);
});
const same = (a, b) => { const k = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\b(it|was|is|the|a|i|again|because|too|so)\b/g, '').split(/\s+/).filter(Boolean).sort().join(' '); return k(a) === k(b); };
const PLAQUE = ['Oil on excuse.', 'Mixed media, mostly guilt.', 'On loan from last week.', 'Artist unknown. We know it was you.', 'Please do not touch. It is still damp.', 'Early period.'];
on('museum', () => {
  const all = [];
  for (const p of now.promises) for (const e of p.excuses) { if (!e.text || e.text === 'no excuse given') continue; const old = all.find(x => same(x.text, e.text)); old ? old.n++ : all.push({ text: e.text.replace(/[.!?]+$/, ''), n: 1, day: e.day, about: p.text }); }
  if (!all.length) return open('The excuse museum', [el('p', '', 'The walls are bare. Either you have kept every promise, or you have not explained yourself yet.')]);
  const list = el('ul', 'frames');
  list.append(...all.sort((a, b) => b.n - a.n).slice(0, 24).map((x, i) => { const li = el('li'); li.append(el('blockquote', '', `“${x.text}”`), el('b', '', x.n > 1 ? `Used ${x.n} times` : nice(x.day)), el('span', '', `Instead of: ${x.about}`), el('span', '', PLAQUE[i % PLAQUE.length])); return li; }));
  open('The excuse museum', [el('p', '', `${all.length} ${all.length === 1 ? 'work' : 'works'} on show. Only you can see them.`), list]);
});

// ---- Promises that come round, and the season
const EVERY = [['', 'Just once'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week']];
document.addEventListener('auntie:repeat', ({ detail: p }) => {
  const list = el('div', 'pick');
  list.append(...EVERY.map(([id, name]) => { const b = btn(name, async () => { await render(await post('repeat', { id: p.id, every: id })); shut(); }, true); b.setAttribute('aria-pressed', String((p.repeat || '') === id)); return b; }));
  open(p.text, [el('p', '', 'How often? When you keep or break it, she starts the next one on a new row.'), list]);
});
on('season', () => {
  const list = el('div', 'pick'), s = now;
  list.append(...[['', 'Christmas'], ['ramadan', 'Ramadan'], ['summer', 'Summer'], ['birthday', 'A birthday']].map(([id, name]) => { const b = btn(name, async () => { await render(await post('season', { season: id })); shut(); $('caption').textContent = id ? `${name}, is it? Very well. The next new sweater will be ${s.seasons.find(x => x.id === id).name}.` : 'Back to Christmas. Good. I never really left.'; $('auntie').scrollIntoView({ block: 'center' }); }, true); b.setAttribute('aria-pressed', String(s.season === id)); return b; }));
  open('What shall I knit next?', [el('p', '', s.rows.length % 5 ? 'The sweater on the needles stays as it is. The next new one gets the pattern you pick.' : 'Your next promise starts a sweater in the pattern you pick.'), list]);
});

// ---- Reminders on this device
const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const apple = /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
on('remindme', async () => {
  if (!can) return open('Reminders', [el('p', '', apple ? 'On an iPhone, first add Auntie to your home screen: tap Share, then “Add to Home Screen”. Open her from there and come back to this button.' : 'This browser cannot show reminders. Her voicemails will wait for you here instead.')]);
  const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription(), { key, on } = await api('reminders');
  const known = old && on.includes([...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(old.endpoint)))].map(b => b.toString(16).padStart(2, '0')).join(''));
  if (known) return open('Reminders are on', [el('p', '', 'When a promise is due, this device gets a nudge and she leaves you a voicemail. The notification never says what the promise was.')], [btn('Turn them off', async () => { await post('reminders', { off: old.endpoint }); await old.unsubscribe(); shut(); })]);
  open('Shall I remind you?', [el('p', '', 'When a promise is due, this device gets one notification a day. It never says what the promise was, in case somebody is looking over your shoulder.')], [btn('Yes, remind me', async () => {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Your browser said no. Allow notifications for this page in its settings, then try again.');
    let sub; try { sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); } catch { throw new Error('This browser could not set up reminders. Try Chrome, Edge, Firefox or Safari on this device.'); }
    await post('reminders', { sub: sub.toJSON() }); open('Reminders are on', [el('p', '', 'Lovely. I shall be watching the calendar.')]);
  })]);
});

// ---- One sweater, more than one device or person
const nameBox = () => { const i = el('input'); i.maxLength = 24; i.id = 'myName'; i.autocomplete = 'given-name'; i.value = now.names?.[now.me] || ''; const l = el('label', '', 'Your first name, for a shared sweater'); l.htmlFor = 'myName'; return [l, i]; };
const saveName = async i => { if (i.value.trim() && i.value.trim() !== now.names?.[now.me]) await render(await post('my-name', { name: i.value })); };
on('shareKey', () => {
  const [l, i] = nameBox(), out = el('div'), table = el('table'), many = Object.keys(now.names || {}).length > 1;
  if (many) { const head = el('tr'); head.append(...['Who', 'Kept', 'Broken', 'Waiting'].map(t => el('th', '', t))); table.append(head, ...now.family.map(f => { const r = el('tr'); r.append(el('td', '', f.name), el('td', '', f.kept), el('td', '', f.broken), el('td', '', f.open)); return r; })); }
  open('Share this sweater', [...(many ? [table] : []), el('p', '', 'A key opens this same sweater on another phone or computer. Use it for yourself, or give it to family and fill one sweater together.'), el('p', '', 'Whoever uses it can read and change every promise here, and you cannot take it back, so only give it to people you trust.'), l, i, out], [btn('Make a key', async () => { await saveName(i); const { key } = await post('key'); out.replaceChildren(el('p', 'key', key), el('p', '', 'It works once, and only for one day. On the other device, press Meet Auntie, open “Settings and extras” and choose “I have a key”.')); })]);
});
on('openKey', () => {
  const i = el('input'), l = el('label', '', 'The key'); i.id = 'theKey'; l.htmlFor = 'theKey'; i.placeholder = 'ABCD-2345'; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.maxLength = 12;
  open('I have a key', [el('p', '', now.promises.length ? 'The sweater you have here is kept. You can go back to it whenever you like.' : 'It opens a sweater that was started somewhere else.'), l, i], [btn('Open it', async () => { await post('open', { key: i.value }); location.reload(); })]);
  i.focus();
});
on('leave', async () => { await post('leave'); location.reload(); });

// ---- For the owner: counts only
on('numbers', async () => {
  const n = await api('numbers'), list = el('ul', 'counts');
  list.append(...[[n.visitors, 'visitors ever'], [n.withPromises, 'made a promise'], [n.todayVisitors, 'talked to her today'], [`${n.used} of ${n.limit}`, 'visitor turns used today'], [n.promises, 'promises'], [n.kept, 'kept'], [n.broken, 'broken'], [n.open, 'waiting'], [n.finished, 'finished sweaters'], [n.shared, 'shared sweaters'], [n.reminders, 'with reminders on']].map(([v, t]) => { const li = el('li'); li.append(el('b', '', v), t); return li; }));
  open("Auntie's numbers", [el('p', '', 'Visitors only, not you. She counts, she does not tell. For credit left, look in your Deepgram and OpenRouter accounts.'), list]);
});

// ---- The film: the real rows, wiped on one at a time, recorded in the browser.
let rec = null, live = false;
function stopFilm() { live = false; if (rec?.state === 'recording') rec.stop(); }
const picture = async (n, upto) => {
  const res = await fetch(`/api/sweater.svg?n=${n}&upto=${upto}`); if (!res.ok) throw new Error('The film jammed. Try again.');
  const t = await res.text(), [, , w, h] = t.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), img = new Image();
  img.src = URL.createObjectURL(new Blob([t.replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' })); await img.decode();
  const c = document.createElement('canvas'), k = 780 / h; c.width = Math.round(w * k); c.height = 780; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); return c;   // drawn once, so every frame is cheap
};
on('film', async () => {
  const s = now, w = s.sweaters.find(w => w.n === shown), rows = s.rows.filter(r => r.sweater === shown).length;
  if (!rows) return open('The sweater film', [el('p', '', 'There is nothing on the needles yet. Make a promise first.')]);
  const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
  if (!type || !HTMLCanvasElement.prototype.captureStream) return open('The sweater film', [el('p', '', 'This browser cannot make films. “Share my sweater” makes a picture instead.')]);
  const reel = el('canvas'), note = el('p', '', 'Winding the wool...'); reel.id = 'reel'; reel.width = 1080; reel.height = 1080; reel.setAttribute('role', 'img'); reel.setAttribute('aria-label', 'Your sweater being knitted, row by row'); open('The sweater film', [reel, note]);
  live = true; const shots = []; for (let i = 0; i <= rows; i++) { shots.push(await picture(shown, i)); if (!live) return; }
  await Promise.all(['90px "Bagel Fat One"', '700 40px "Atkinson Hyperlegible"'].map(f => document.fonts.load(f))).catch(() => {});
  const x = reel.getContext('2d'), START = 700, ROW = 1000, END = 2600, total = START + rows * ROW + END, left = (1080 - shots[0].width) / 2, top = 150;
  const paint = t => {
    const sky = x.createLinearGradient(0, 0, 0, 1080); [[0, '#fffaf0'], [.35, '#dcdcff'], [.8, '#b3aff3'], [1, '#ffcdb0']].forEach(([a, c]) => sky.addColorStop(a, c)); x.fillStyle = sky; x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = '#ffffffd9'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc((i * 397) % 1080, ((i * 613) % 1140 + t * (.03 + i % 5 * .012)) % 1140 - 30, 3 + i % 6, 0, 7); x.fill(); }
    const at = Math.max(0, Math.min(rows, (t - START) / ROW)), done = Math.floor(at), part = at - done; x.drawImage(shots[done], left, top);
    if (part) { const y = (171 - 34 + 27 + done * 126 - 14) * 780 / 887, h = 126 * 780 / 887 * Math.min(1, part * 1.35); x.save(); x.beginPath(); x.rect(0, 0, 1080, top + y + h); x.clip(); x.drawImage(shots[done + 1], left, top); x.restore(); }
    x.textAlign = 'center'; x.fillStyle = '#b3263a'; x.font = '74px "Bagel Fat One",Georgia,serif'; x.fillText('Knitted by Auntie Tinsel', 540, 100, 1000);
    if (t > START + rows * ROW) { const settled = w.counts.kept + w.counts.broken + w.counts.excuse; x.fillStyle = '#1c1440'; x.beginPath(); x.roundRect(110, 945, 860, 112, 30); x.fill(); x.fillStyle = '#fff6e0'; x.font = '58px "Bagel Fat One",Georgia,serif'; x.fillText(settled ? `${w.ugliness}% ugly. ${w.title || verdict(w.ugliness)}` : 'Barely begun', 540, 1021, 800); }
  };
  paint(0); const bits = [], mine = rec = new MediaRecorder(reel.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }); mine.ondataavailable = e => bits.push(e.data);
  const over = new Promise(ok => { mine.onstop = ok; }); mine.start(); const t0 = performance.now(); note.textContent = 'Filming. Keep this page open for a few seconds.';
  await new Promise(ok => { const step = () => { const t = performance.now() - t0; if (!live || t > total) return ok(); paint(t); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  if (mine.state === 'recording') mine.stop(); await over; if (!live) return; live = false;
  const ext = type.includes('mp4') ? 'mp4' : 'webm', film = new Blob(bits, { type: type.split(';')[0] }), url = URL.createObjectURL(film), save = el('a', 'button', 'Save the film'); save.href = url; save.download = `my-tinsel-sweater.${ext}`;
  const show = el('video'); show.id = 'reel'; show.src = url; show.controls = show.loop = show.muted = show.playsInline = true; show.play().catch(() => {});
  open('Your sweater film', [show, el('p', '', ext === 'mp4' ? 'It shows the sweater, never your promises.' : 'It shows the sweater, never your promises. This browser saves WebM, which X does not take. Safari or a newer Chrome saves MP4.')], []); acts.prepend(save);
});
