const $ = id => document.getElementById(id);
const player = new Audio();
const MIC = { audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
let recorder, busy = false, unread = [], now = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 900px)');

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || '';   // so her "tomorrow" is your tomorrow
async function api(path, opts = {}) {
  const res = await fetch('/api/' + path, { ...opts, headers: { 'x-auntie': '1', 'x-tz': ZONE, ...opts.headers } })
    .catch(() => { throw new Error("I can't reach Auntie. Check your connection, then try again."); });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'login') { const mine = now && !now.guest; showDoor(mine); if (!mine) $('meetError').textContent = 'I have lost your place, dear. Press Meet Auntie to begin again.'; }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { heard: data.heard });
  return data;
}
const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data || {}) });

// The front door is the landing page. `ask` opens the passcode straight away.
function showDoor(ask = false) {
  $('room').hidden = true; $('door').hidden = false; $('dock').hidden = true; document.title = 'Auntie Tinsel'; remember(false); welcome();
  if (ask === true && !$('knockbox').open) { $('knockbox').showModal(); $('code').focus(); }
}
// Only remembers that this browser was let in, so the right page shows without a flash.
function remember(on) { try { on ? localStorage.setItem('auntie-in', '1') : localStorage.removeItem('auntie-in'); } catch {} }
const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

async function render(s) {
  // The server was updated while this page was open: load the matching page.
  if (now && now.build !== s.build && !telling) return location.reload();
  now = s;
  $('door').hidden = true; $('room').hidden = false; if (!telling) remember(true); $('ticket').hidden = !s.guest; $('meetError').textContent = '';
  $('day').textContent = nice(s.today);
  ribbon(s);
  pickSweater(s);
  const one = s.sweaters.find(w => w.n === shown) || { counts: s.counts, ugliness: 0, title: '' }, { kept, broken, excuse, pending } = one.counts;
  const settled = kept + broken + excuse, ever = s.counts.kept + s.counts.broken + s.counts.excuse, left = 5 - settled - pending;
  document.querySelector('.tag').hidden = !settled; $('score').textContent = one.ugliness + '%';
  $('design').textContent = one.design || s.designs[shown % s.designs.length];
  $('verdict').textContent = one.title ? `“${one.title}”` : settled ? verdict(one.ugliness) : pending ? 'Still on the needles.' : '';
  const parts = [[kept, 'kept'], [broken, 'broken'], [excuse, 'postponed'], [pending, 'waiting']].filter(([n]) => n).map(([n, w]) => `${n} ${w}`);
  $('tally').textContent = parts.join(', ');
  // The three samples stay until a promise of yours has shown how it works.
  $('legend').hidden = ever > 0; if (!ever) legend(); $('save').hidden = !s.rows.length;
  $('room').classList.toggle('first', s.promises.length === 1 && s.counts.pending === 1);
  $('taphint').textContent = (pending && !ever ? 'It stays half knitted until she knows what you did.' : 'Tap any row for its story.') + (left > 0 && shown === s.sweaters.at(-1)?.n ? ` ${left} empty ${left === 1 ? 'row' : 'rows'} left.` : '');
  $('taphint').hidden = !s.rows.length; $('toast').hidden = !ever;
  $('hints').hidden = s.promises.length > 0;
  const fresh = !s.promises.length && !s.rows.length, first = s.promises.length === 1 && s.counts.pending === 1 && s.rows.length === 1;
  $('firstnote').hidden = !fresh && !first; $('firstnote').textContent = fresh ? 'Your first promise goes here' : 'Your first row! Tap it';
  unread = s.messages.filter(m => m.unread); $('voicemail').hidden = !unread.length;
  $('voicemail').textContent = unread.length > 1 ? `Auntie left you ${unread.length} voicemails. Play the first` : 'Auntie left you a voicemail. Play it';
  document.title = (unread.length ? `(${unread.length}) ` : '') + 'Auntie Tinsel';
  // Did that just finish a sweater? Only a change you made here counts, not a page load.
  const last = done; done = new Set(s.sweaters.filter(w => w.done).map(w => w.n)); const fresh5 = last && !telling ? [...done].find(n => !last.has(n)) : undefined;
  await renderSweater(s);
  if (fresh5 !== undefined) finale(s.sweaters.find(w => w.n === fresh5));
  renderPromises(s);                                    // after the sweater: each tag borrows its row's knitting
  layStrand();
  const at = s.sweaters.findIndex(w => w.n === shown), all = s.sweaters.length;
  $('shelf').hidden = all < 2; $('shelfText').textContent = `Sweater ${at + 1} of ${all}`;
  document.dispatchEvent(new CustomEvent('auntie:state', { detail: s }));
  $('olderSweater').disabled = at < 1; $('newerSweater').disabled = at === all - 1;
}
// ---- The ceremony. Five promises, five outcomes, one name nobody asked for.
let done = null;
const WELL = [[0, 'Perfect. I do not trust it for one second.'], [1, 'You may wear this one in front of guests.'], [40, 'It is hideous, dear. I have never been prouder.'], [70, 'I shall be sitting at the other end of the table.'], [100, 'Marjorie has fainted.']];
function finale(w) {
  if (!w) return;
  setTimeout(() => {
    if (telling || document.querySelector('dialog[open]')) return;
    $('finalePic').src = `/api/sweater.svg?n=${w.n}&v=${Date.now()}`; $('finaleDesign').textContent = `${w.design}, finished`; $('finaleTitle').textContent = w.title;
    $('finaleScore').textContent = `${w.ugliness}% ugly`; $('finaleTally').textContent = `${w.counts.kept} kept, ${w.counts.broken} broken`; $('finaleSaid').textContent = `“${WELL.findLast(([n]) => w.ugliness >= n)[1]}”`;
    $('finale').showModal(); $('finaleShare').focus(); sfx('streak');
    if (calm.matches) return;
    const colours = ['#d8344a', '#ffcf3f', '#5fdccd', '#ff93ab', '#5a4bd0', '#fffaf0'], box = $('finale').getBoundingClientRect();
    for (let i = 0; i < 34; i++) {
      const f = el('i', 'fluff'), size = 10 + (i * 7) % 16, a = i * 2.4, far = 150 + (i * 53) % 260; f.style.cssText = `width:${size}px;height:${size}px;left:${box.width / 2}px;top:38%;background:${colours[i % colours.length]}`;
      $('finale').append(f);
      f.animate([{ transform: 'translate(-50%,-50%) scale(.2)' }, { transform: `translate(${Math.cos(a) * far}px, ${Math.sin(a) * far * .8 - 60}px) scale(1)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * far * 1.15}px, ${box.height}px) rotate(200deg)`, opacity: 0 }], { duration: 1500 + (i * 90) % 900, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = () => f.remove();
    }
  }, calm.matches ? 0 : 2700);                          // after the last row has been knitted
}
$('finaleClose').onclick = () => $('finale').close(); $('finaleShare').onclick = () => { $('finale').close(); $('save').click(); };
// Five rows to a sweater. She shows the one that just changed, or the one she is
// working on, until you ask for another.
let shown = 0;
function pickSweater(s) {
  const changed = drawn ? s.rows.filter(r => drawn.looks.get(r.id) !== look(r)) : [];
  if (changed.length) shown = changed.at(-1).sweater;
  else if (!drawn || !s.sweaters.some(w => w.n === shown)) shown = s.sweaters.at(-1)?.n ?? 0;
}
// Changing sweaters is like sliding them along a rail: one leaves, the next swings in.
let heading = null, trip = 0;                           // where quick taps are taking you; only the last one lands
async function swap(n, step) {
  heading = n; const mine = ++trip;
  const box = $('sweater'), move = (frames, ms, ease) => calm.matches ? null : box.animate(frames, { duration: ms, easing: ease, fill: 'none' }).finished.catch(() => {});
  await move([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-90 * step}px) rotate(${3 * step}deg)`, opacity: 0 }], 170, 'ease-in');
  if (mine !== trip) return;
  heading = null; if (busy) return;                    // she started knitting meanwhile
  shown = n; await render(now);
  move([{ transform: `translateX(${90 * step}px) rotate(${-5 * step}deg)`, opacity: 0 }, { transform: `rotate(${2.4 * step}deg)`, opacity: 1, offset: .5 }, { transform: `rotate(${-1.1 * step}deg)`, offset: .78 }, { transform: 'none' }], 620, 'ease-out');
}
const browse = step => async () => { const i = now.sweaters.findIndex(w => w.n === (heading ?? shown)) + step; if (!now.sweaters[i]) return; await swap(now.sweaters[i].n, step); const b = $(step < 0 ? 'olderSweater' : 'newerSweater'); (b.disabled ? $(step < 0 ? 'newerSweater' : 'olderSweater') : b).focus({ preventScroll: true }); };
// Every sweater at once, newest first. Tap one to put it on the page.
$('allSweaters').onclick = () => {
  const { kept, broken, excuse, pending } = now.counts, all = now.sweaters.length;
  const count = c => [[c.kept, 'kept'], [c.broken, 'broken'], [c.excuse, 'postponed'], [c.pending, 'waiting']].filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(', ');
  $('closetSum').textContent = `${all} sweaters, ${kept + broken + excuse + pending} promises: ${count(now.counts)}.`;
  $('closetList').replaceChildren(...now.sweaters.map((w, i) => {
    const li = el('li'), b = el('button', 'quiet'), pic = el('img'), settled = w.counts.kept + w.counts.broken + w.counts.excuse;
    const days = now.rows.filter(r => r.sweater === w.n).map(r => now.promises.find(p => p.id === r.promise)?.made || r.day).sort();
    pic.src = `/api/sweater.svg?n=${w.n}&v=${Date.now()}`; pic.alt = '';
    b.append(pic, el('b', '', w.title || w.design), el('span', w.done ? 'done' : '', `Sweater ${i + 1}: ${w.title ? w.design : w.done ? 'finished' : 'on the needles'}`), el('span', '', settled ? `${w.ugliness}% ugly` : 'Just started'), el('span', '', count(w.counts)), el('span', '', days[0] === days.at(-1) ? nice(days[0]) : `${nice(days[0])} to ${nice(days.at(-1))}`));
    if (w.n === shown) b.setAttribute('aria-current', 'true');
    b.onclick = async () => { $('closet').close(); if (w.n !== shown) await swap(w.n, w.n > shown ? 1 : -1); $('hang').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); };
    li.append(b); return li;
  }).reverse());
  $('closet').showModal(); $('closet').scrollTop = 0;
};
$('closetClose').onclick = () => $('closet').close();
$('olderSweater').onclick = browse(-1); $('newerSweater').onclick = browse(1);

// Six finished tags fill whole rows. The rest fold away only when there are
// enough of them to be worth a button, never for one or two.
const FEW = 6, WORTH = 4, BATCH = 12; let finishedShown = FEW;
$('more').onclick = () => {
  const first = now.promises.filter(p => p.status === 'open').length + finishedShown, all = now.promises.length;
  const opening = $('promises').children.length < all; finishedShown = opening ? finishedShown + BATCH : FEW;
  renderPromises(now);
  (opening ? $('promises').children[first].querySelector('.name') : $('more')).focus({ preventScroll: !opening });
};
function renderPromises(s) {
  const finished = s.promises.filter(p => p.status !== 'open').map((p, i) => [p, i]).sort(([a, i], [b, j]) => (b.closed || '').localeCompare(a.closed || '') || j - i).map(([p]) => p);
  const whose = Object.keys(s.names || {}).length > 1 ? s.names : {}, items = [...s.promises.filter(p => p.status === 'open').sort((a, b) => a.due.localeCompare(b.due)), ...finished.slice(0, finished.length < FEW + WORTH || finished.length - finishedShown < WORTH ? finished.length : finishedShown)];
  const shownNow = items.length - s.promises.filter(p => p.status === 'open').length, left = finished.length - shownNow;
  $('more').hidden = finished.length < FEW + WORTH;
  $('more').textContent = left > 0 ? `Show ${Math.min(left, BATCH)} older ${left === 1 ? 'promise' : 'promises'}` : 'Show fewer';
  $('promises').replaceChildren(...items.map(p => {
    const li = el('li', p.status), late = p.status === 'open' && p.due < s.today;
    const name = el('button', 'name', p.text), row = s.rows.find(r => r.promise === p.id);
    name.onclick = () => row && openStory(row.id);
    const about = el('div', 'about'), knitted = el('span', 'swatch'); if (row) patch(knitted, row.id, 110, 2); knitted.setAttribute('aria-hidden', 'true');
    li.append(knitted, about);
    const soon = p.status === 'open' && p.due === s.today, why = p.excuses.findLast(e => e.text !== 'no excuse given');
    about.append(name, el('span', `when${late ? ' late' : soon ? ' soon' : ''}`, dueWords(p, s.today)));
    if (p.status === 'open' && !telling) { const again = el('button', 'round-again', 'Repeat'); again.setAttribute('aria-label', `Repeat: ${p.text}`); again.onclick = () => document.dispatchEvent(new CustomEvent('auntie:repeat', { detail: p })); about.append(again); }
    if (p.repeat) about.append(el('span', 'round', { daily: 'Every day', weekdays: 'Every weekday', weekly: `Every ${new Date(p.due + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' })}` }[p.repeat]));
    if (whose[p.by]) about.append(el('span', 'whose', whose[p.by]));
    if (why && p.status !== 'kept') about.append(el('span', 'why', `You said: “${why.text}”`));
    if (p.status === 'open') {
      const quick = el('div', 'quick'); quick.append(...answers(p, s.today, label => `${label}: ${p.text}`));
      const fixIt = el('button', 'fix', 'Fix'); fixIt.setAttribute('aria-label', `Fix: ${p.text}`); fixIt.onclick = () => amend(p);
      about.append(quick, fixIt);
    }
    return li;
  }));
  if (!items.length) $('promises').append(el('li', 'empty', 'Nothing yet. She finds that suspicious.'));
}
const amend = p => draft(`You wrote down "${p.text}, ${p.due === now.today ? 'today' : nice(p.due)}" wrong. I said `);
// The three answers she accepts, on a promise's tag and in its story.
function answers(p, today, say = null) {
  const add = (label, fn) => { const b = el('button', 'quiet', label); if (say) b.setAttribute('aria-label', say(label)); b.onclick = () => { if ($('story').open) $('story').close(); fn(); }; return b; };
  return [add('Did it', () => { wake(); tell({ text: `I did it: ${p.text}.`, act: { id: p.id, outcome: 'kept' } }); }),
    add("Didn't", () => draft(`I didn't ${p.text} because `, { id: p.id, outcome: 'broken' })),
    add('Later', () => { const d = after(p.due > today ? p.due : today); draft(`I'll ${p.text} ${d === after(today) ? 'tomorrow' : `on ${nice(d)}`} instead because `, { id: p.id, outcome: 'later', due: d }); })];
}
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
function dueWords(p, today) {
  if (p.status !== 'open') return `${p.status === 'kept' ? 'Kept' : 'Broken'}${p.closed ? ` ${p.closed === today ? 'today' : nice(p.closed)}` : ''}`;
  const days = Math.round((Date.parse(p.due) - Date.parse(today)) / 864e5);
  const due = days < 0 ? `Overdue by ${-days} ${days === -1 ? 'day' : 'days'}` : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due ${nice(p.due)}`;
  return due + (p.slips ? `. Postponed ${times(p.slips)}` : '');
}
const after = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
// Buttons know exactly what happened, so the sweater moves first and she comments after.
let intent = null;
async function tell(payload) { const r = await turn(() => post('say', payload)); react(r); return r; }
async function react(r) {
  if (!r?.react) return;
  const remark = post('react', { id: r.react }).catch(() => ({}));   // the clever part, on its way
  const gasp = r.quick && say(r.quick), mine = speaking;               // the gasp, already recorded
  await gasp; if (mine !== speaking || busy) return;
  $('auntie').classList.add('thinking');
  const x = await remark;
  if (x.state && !busy) await render(x.state);
  if (mine !== speaking || busy) return;
  $('auntie').classList.remove('thinking'); if (x.message) say(x.message);
}
function draft(text, act) { intent = act ? { ...act, start: text } : null; const t = $('text'); t.value = text; t.focus(); t.setSelectionRange(text.length, text.length); t.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); }

// ---- The sweater. The server draws it; the page animates only what changed.
let drawn = null;                                       // what is on screen: row id -> { kind, slips, html }
const look = r => `${r.kind}:${r.slips || 0}`;
async function renderSweater(s) {
  const sign = shown + JSON.stringify(s.rows.map(r => [r.id, look(r), r.text]));
  if (drawn?.sign === sign) return;
  const wanted = shown; let svg = s.svg;                                      // the made-up week brings its own
  if (!svg) { const res = await fetch('/api/sweater.svg?n=' + shown); if (!res.ok) return; svg = await res.text(); if (wanted !== shown) return; }   // you moved on while it was being drawn
  $('sweater').innerHTML = svg;            // our own server-drawn SVG, text escaped there
  const next = { sign, sweater: shown, rows: new Map(), cutAt: new Map(), at: [] };
  $('sweater').querySelectorAll('.band').forEach(b => { next.at.push(b.innerHTML); if (b.dataset.row) { next.rows.set(b.dataset.row, b.innerHTML); next.cutAt.set(b.dataset.row, Number(b.dataset.swatch)); } });
  next.bits = new Map([...$('sweater').querySelectorAll('.bits')].map(b => [b.dataset.for, b.innerHTML]));
  next.looks = new Map(s.rows.map(r => [r.id, look(r)]));
  const was = drawn; drawn = next;
  if (!was) return;
  const changed = s.rows.filter(r => was.looks.get(r.id) !== look(r) && next.rows.has(r.id));
  if (!changed.length) return;
  if (!narrow.matches) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });      // her face and the whole sweater, together
  else if (!telling) $('sweater').querySelector(`[data-open="${changed.at(-1).id}"]`)?.scrollIntoView({ block: narrow.matches ? 'center' : 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  if (!calm.matches) changed.slice(-4).forEach((r, i) => knit(r, was.rows.get(r.id) ?? (was.sweater === shown ? was.at[r.slot] : '') ?? '', i * 350));
}

// A piece of one row, cut from the sweater on screen. Our own drawing, no user text in it.
const BAND = 99, cut = (band, bits, w, times = 1, from = 0) => band ? `<svg viewBox="${from} 0 ${w} ${BAND * times}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${band}<rect x="${from}" width="${w}" height="${BAND * times}" fill="url(#ply)"/>${bits || ''}${times > 1 ? `<g transform="translate(0 ${BAND})">${band}${bits || ''}</g>` : ''}</svg>` : '';
const swatch = (id, w, times) => cut(drawn?.rows.get(id), drawn?.bits.get(id), w, times, w < 500 ? Math.min(560 - w, drawn?.cutAt.get(id) || 0) : 0);
// Rows still on the sweater are cut from it. Older ones are fetched once and kept.
const scraps = new Map();
async function patch(box, id, w, times) {
  box.innerHTML = swatch(id, w, times); box.dataset.row = id;
  if (box.innerHTML) return;
  try {
    if (!scraps.has(id)) scraps.set(id, api('scrap/' + id));
    const s = await scraps.get(id);
    if (box.dataset.row === id) box.innerHTML = cut(s.band, s.bits, w, times, w < 500 ? Math.min(560 - w, s.at) : 0);
  } catch { scraps.delete(id); }                       // plain wool is fine
}
// Pieces of the made-up sample sweater, one for each thing that can happen to a promise.
let sampleDoc = null;
async function sample(kind, w) {
  const doc = await (sampleDoc ??= fetch('/sample.svg').then(r => r.text()).then(t => new DOMParser().parseFromString(t, 'image/svg+xml')).catch(e => { sampleDoc = null; throw e; }));
  const band = [...doc.querySelectorAll(`.band[data-kind="${kind === 'again' ? 'broken' : kind}"]`)].at(kind === 'again' ? -1 : 0);
  return cut(band.innerHTML, doc.querySelector(`.bits[data-for="${band.dataset.row}"]`)?.innerHTML, w, 1, Math.min(560 - w, Number(band.dataset.swatch) || 0));
}
let legendDone = false;
async function legend() {
  if (legendDone) return; legendDone = true;
  try {
    document.querySelector('#legend ul').replaceChildren(...await Promise.all([['kept', 'Keep it'], ['excuse', 'Postpone it'], ['broken', 'Break it']].map(async ([kind, word]) => { const li = el('li'); li.innerHTML = await sample(kind, 220); li.append(el('b', '', word)); return li; })));
  } catch { legendDone = false; }
}

// ---- The yarn that runs from the talk button into the sweater. It carries your voice.
let level = 0, yarnOn = false;
function layStrand(t = 0) {
  const room = $('room').getBoundingClientRect(), ball = $('talk').querySelector('svg').getBoundingClientRect(), rows = [...$('sweater').querySelectorAll('.hit')], mid = e => { const r = e.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - ball.top - ball.height / 2); };
  // Beside the sweater it ties into the nearest row. On a phone it hangs down to the newest.
  const end = (narrow.matches ? rows.at(-1) : rows.sort((a, b) => mid(a) - mid(b))[0]) || $('sweater').querySelector('.band');
  if (!end || !ball.width) return;
  const to = end.getBoundingClientRect(), below = narrow.matches, A = below ? [ball.left - room.left + 6, ball.top + ball.height / 2 - room.top] : [ball.left + ball.width / 2 - room.left, ball.top + ball.height * .8 - room.top], B = [to.left - room.left + 6, to.top + to.height / 2 - room.top];
  // On a phone it hangs down the left margin. Beside a short sweater it sags across.
  // Beside a longer one it climbs the gap between the columns until it is level
  // with the wool, and only then turns in, so it can never cross the words.
  const gap = $('ledger').getBoundingClientRect().left - room.left - 26, hem = $('sweater').getBoundingClientRect().bottom - room.top;
  const legs = below ? [[A, [-50, A[1] + 10], [-50, B[1] - 10], B]]
    : A[1] < hem + 90 ? [[A, [A[0] + 130, A[1] + 50], [B[0] - 120, B[1] + 70], B]]
    : [[A, [A[0] + 130, A[1] + 60], [gap, hem + (A[1] - hem) * .6], [gap, hem - 10]], [[gap, hem - 10], [gap, hem - 70], [B[0] - 70, B[1] + 20], B]];
  const heard = $('talk').getAttribute('aria-pressed') === 'true', spoken = $('auntie').classList.contains('talking'), amp = calm.matches ? 0 : heard ? 3 + level * 26 : spoken ? 5 + 4 * Math.sin(t / 90) : 0;
  let d = '';
  for (let i = 0; i <= 80; i++) {
    const u = i / 80, at = Math.min(legs.length - 1, Math.floor(u * legs.length)), t1 = u * legs.length - at, v = 1 - t1, [P, Q, R, S] = legs[at];
    const q = k => v ** 3 * P[k] + 3 * v * v * t1 * Q[k] + 3 * v * t1 * t1 * R[k] + t1 ** 3 * S[k];
    const off = amp * Math.sin(u * 34 - t / 70 * (spoken ? -1 : 1)) * Math.sin(Math.PI * u);
    d += `${i ? 'L' : 'M'}${q(0).toFixed(1)} ${(q(1) + off).toFixed(1)}`;
  }
  $('strand').querySelectorAll('path').forEach(p => p.setAttribute('d', d));
  return heard || spoken;
}
function sway() { if (yarnOn) return; yarnOn = true; const step = t => { if (layStrand(t) && !calm.matches) requestAnimationFrame(step); else { yarnOn = false; layStrand(); } }; requestAnimationFrame(step); }
addEventListener('scroll', () => { if (!$('room').hidden && !yarnOn && !narrow.matches) layStrand(); }, { passive: true });
new ResizeObserver(() => { if (!$('room').hidden) layStrand(); }).observe($('room'));

const W = 56, H = 11, SW = 10, SH = 9, TIME = { pending: 1300, kept: 2300, broken: 2000, excuse: 1500 };
function knit(row, before, delay) {
  const root = $('sweater').querySelector('svg'), band = root.querySelector(`.band[data-row="${row.id}"]`);
  const bits = root.querySelector(`.bits[data-for="${row.id}"]`);
  const fresh = svgEl('g', { 'clip-path': `url(#knit-${row.id})` }), stale = svgEl('g', {}), clip = svgEl('path', { d: 'M0 0' });
  fresh.append(...band.childNodes); stale.innerHTML = before;
  const def = svgEl('clipPath', { id: `knit-${row.id}` }); def.append(clip); root.querySelector('defs').append(def);
  const needles = svgEl('g', { visibility: 'hidden' });
  needles.append(svgEl('path', { d: 'M0 0L-62 -58M0 0L62 -58', stroke: '#e0ab4a', 'stroke-width': 7, 'stroke-linecap': 'round' }), svgEl('circle', { cx: -62, cy: -58, r: 9, fill: '#b3263a' }), svgEl('circle', { cx: 62, cy: -58, r: 9, fill: '#b3263a' }));
  band.append(stale, fresh); band.parentNode.append(needles);
  if (bits) bits.style.visibility = 'hidden';
  const t0 = performance.now() + delay, total = W * H; let tick = 0;
  const step = t => {
    if (!band.isConnected) return;                      // a newer sweater replaced this one
    let p = Math.min(1, Math.max(0, (t - t0) / TIME[row.kind]));
    if (row.kind === 'broken' && p < 1) p = Math.max(0, p - 0.06 * Math.abs(Math.sin(p * 40)));   // furious, uneven knitting
    const n = Math.floor(p * total), y = Math.floor(n / W), c = n % W, right = y % 2 === 0;
    clip.setAttribute('d', `M0 0H${W * SW}V${y * SH + (y ? 4 : 0)}H0z` + (y < H ? (right ? `M0 ${y * SH}h${c * SW}v13h${-c * SW}z` : `M${W * SW} ${y * SH}h${-c * SW}v13h${c * SW}z`) : ''));
    if (p > 0) { needles.setAttribute('visibility', 'visible'); if (t - tick > (row.kind === 'broken' ? 55 : 85)) { tick = t; sfx('click'); } }
    needles.setAttribute('transform', `translate(${right ? c * SW : (W - c) * SW} ${y * SH + 8}) rotate(${n % 2 ? 9 : -9})`);
    if (p < 1) return requestAnimationFrame(step);
    needles.remove(); def.remove(); band.replaceChildren(...fresh.childNodes); finish(row, band, bits);
  };
  requestAnimationFrame(step);
}
function finish(row, band, bits) {
  const first = row.kind === 'pending' && now.rows.length === 1;     // the very first row deserves a fuss
  sfx(first ? 'kept' : row.kind === 'kept' && row.streak > 2 ? 'streak' : row.kind);
  if (bits) {
    bits.style.visibility = '';
    [...bits.children].forEach((b, i) => { const g = svgEl('g', { class: row.kind === 'excuse' ? 'spool' : 'pop' }); g.style.animationDelay = `${i * 70}ms`; b.replaceWith(g); g.append(b); });
  }
  if (row.kind === 'broken') { $('sweater').classList.add('horror'); setTimeout(() => $('sweater').classList.remove('horror'), 900); }
  if (row.kind === 'kept' || first) {
    const glow = svgEl('g', { 'pointer-events': 'none' });
    glow.append(svgEl('path', { d: 'M0 0h50l-28 99h-50z', fill: '#fff', opacity: .45, class: 'shine' }));
    for (let i = 0; i < 11; i++) { const s = svgEl('g', { transform: `translate(${25 + i * 48} ${18 + (i * 37) % 66})` }), p = svgEl('path', { d: 'M0-15L4-4 15 0 4 4 0 15-4 4-15 0-4-4z', fill: '#fff3c4', class: 'spark' }); p.style.animationDelay = `${i * 80}ms`; s.append(p); glow.append(s); }
    band.append(glow); setTimeout(() => glow.remove(), 2000);
  }
}

// ---- Small sounds, made here rather than downloaded. The button in the corner mutes them.
let noisy = true, desk; try { noisy = localStorage.getItem('auntie-sound') !== 'off'; } catch {}
function sfx(kind) {
  if (!noisy || calm.matches && kind === 'click') return;
  try {
    desk ??= new AudioContext(); if (desk.state === 'suspended') desk.resume();
    const at = desk.currentTime, note = (f, t, len, type = 'sine', vol = .07, to = f) => { const o = desk.createOscillator(), g = desk.createGain(); o.type = type; o.frequency.setValueAtTime(f, at + t); o.frequency.exponentialRampToValueAtTime(to, at + t + len); g.gain.setValueAtTime(vol, at + t); g.gain.exponentialRampToValueAtTime(.0001, at + t + len); o.connect(g).connect(desk.destination); o.start(at + t); o.stop(at + t + len); };
    if (kind === 'click') note(1700 + Math.random() * 900, 0, .025, 'triangle', .025);
    if (kind === 'kept') [523, 659, 784].forEach((f, i) => note(f, i * .09, .5));
    if (kind === 'streak') [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * .09, .7));
    if (kind === 'broken') [[233, 220], [220, 208], [208, 196], [196, 130]].forEach(([f, to], i) => note(f, i * .2, i === 3 ? .7 : .19, 'sawtooth', .03, to));
    if (kind === 'excuse') note(300, 0, .45, 'triangle', .07, 90);
  } catch {}
}
const soundLabel = () => { $('sound').setAttribute('aria-label', 'Knitting sounds'); $('sound').title = noisy ? 'Knitting sounds on' : 'Knitting sounds off'; $('sound').setAttribute('aria-pressed', noisy); };
$('sound').onclick = () => { noisy = !noisy; try { localStorage.setItem('auntie-sound', noisy ? 'on' : 'off'); } catch {} soundLabel(); sfx('kept'); };
soundLabel();

// ---- The story behind a row
const STATUS = { pending: 'Waiting', kept: 'Kept', broken: 'Broken', excuse: 'Postponed' };
const FACE = { pending: 'suspicious', kept: 'proud', broken: 'scandalized', excuse: 'disappointed' };
let storyAt = 0;
function openStory(id, from) {
  storyAt = now.rows.findIndex(r => r.id === id); if (storyAt < 0) return;
  const r = now.rows[storyAt], p = now.promises.find(p => p.id === r.promise), open = p?.status === 'open';
  patch($('storySwatch'), r.id, 560); $('story').dataset.kind = r.kind;
  $('storyTitle').textContent = r.text; $('storyStatus').textContent = STATUS[r.kind];
  $('storyPlace').textContent = `Row ${r.slot + 1}${now.sweaters.length > 1 ? ` of sweater ${now.sweaters.findIndex(w => w.n === r.sweater) + 1}` : ''}`;
  // What happened, in the order it happened.
  const line = [], add = (day, text, kind = '') => line.push([day, text, kind]), said = e => e && e.text !== 'no excuse given' ? `You said: “${e.text}”` : 'You gave no excuse.';
  if (p) {
    const last = p.status === 'broken' && p.excuses.at(-1)?.day === p.closed ? p.excuses.at(-1) : null;
    add(p.made, `You promised it for ${nice(p.firstDue || p.due)}.`);
    p.excuses.filter(e => e !== last).forEach(e => add(e.day, `You put it off. ${said(e)}`, 'excuse'));
    if (p.nags) add('', `Auntie asked about it ${times(p.nags)}.`);
    if (p.status === 'kept') add(p.closed, `You did it!${r.streak > 2 ? ` That made ${r.streak} kept in a row, so she knitted in gold stars.` : ''}`, 'kept');
    if (p.status === 'broken') add(p.closed, `You didn't do it. ${said(last)}${r.again ? ` She has heard this one before${Number(r.again) > 1 ? `, ${times(Number(r.again))}` : ''}.` : ''}`, 'broken');
    if (open) add('', `${dueWords({ ...p, slips: 0 }, now.today)}. She is watching.`, 'pending');
  } else add(r.day, r.note ? `You said: “${r.note}”` : 'She knitted this row.', r.kind);
  $('storyLine').replaceChildren(...line.map(([day, text, kind]) => { const li = el('li', kind); if (day) li.append(el('b', '', nice(day))); li.append(el('span', '', text)); return li; }));
  const face = $('auntie').querySelector('.portrait').cloneNode(true); face.removeAttribute('role'); face.removeAttribute('aria-label'); $('storyFace').replaceChildren(face); $('storyFace').dataset.mood = FACE[r.kind];
  $('storySaid').textContent = r.comment ? `“${r.comment}”` : 'Auntie knitted this one before she started keeping notes.';
  $('older').disabled = storyAt === 0; $('newer').disabled = storyAt === now.rows.length - 1;
  $('storyDo').hidden = !open; if (open) $('storyDo').querySelector('.quick').replaceChildren(...answers(p, now.today));
  $('wrong').onclick = () => { $('story').close(); amend(p); };
  if ($('story').open) { $('story').scrollTop = 0; return; }
  $('story').showModal();
  // It opens out of the row you touched.
  const a = from?.getBoundingClientRect(), b = $('story').getBoundingClientRect();
  if (a?.width && !calm.matches) $('story').animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1)' });
}
$('sweater').onclick = e => { const id = e.target.closest?.('[data-open]')?.dataset.open; if (id) openStory(id, e.target.closest('[data-open]')); };
$('sweater').onkeydown = e => { const id = e.target.dataset?.open; if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openStory(id, e.target); } };
$('older').onclick = () => openStory(now.rows[storyAt - 1].id); $('newer').onclick = () => openStory(now.rows[storyAt + 1].id);
$('storyClose').onclick = () => $('story').close(); $('speechClose').onclick = () => $('speech').close();
$('speech').onclose = () => hush();

const SAID = { added: c => `${c.slot === 0 && c.sweater ? 'Your sweater is full, so she cast on a new one' : 'New row started'}: ${c.text}, due ${nice(c.due)}`, already: c => `Already on her list: ${c.text}`, kept: c => `Kept: ${c.text}`, broken: c => `Broken: ${c.text}`, postponed: c => `Moved to ${nice(c.due)}: ${c.text}`, corrected: c => `Corrected: ${c.text}, due ${nice(c.due)}`, forgotten: c => `Taken off the list: ${c.text}`, full: () => 'Her notebook is full', repeats: c => `Next time: ${c.text}, ${nice(c.due)}` };
function showChanges(list = []) { $('changes').replaceChildren(...list.map(c => el('li', c.type === 'broken' ? 'bad' : c.type === 'postponed' ? 'slip' : 'good', SAID[c.type](c)))); }

let lastSaid = null;
$('again').onclick = () => { wake(); say(lastSaid); };
let words = '';                                         // what the bubble goes back to if a turn fails
const unwait = () => { $('caption').classList.remove('pending'); $('caption').textContent = words; $('again').hidden = !lastSaid; };
function wait(text) { $('again').hidden = true; $('caption').textContent = text; $('caption').classList.add('pending'); }
function show(m) {
  const a = $('auntie'); a.classList.remove('react'); void a.offsetWidth; a.dataset.mood = m.mood || 'cheerful'; if (m.id) a.classList.add('react');
  lastSaid = m.id && !m.toast && !m.letter && !m.id.startsWith('quick-') ? m : null; $('again').hidden = !lastSaid;
  $('caption').classList.remove('pending'); $('caption').textContent = words = m.toast ? 'I gave a toast in your honour, dear. There was barely a dry eye.' : m.letter ? 'I have read my Christmas letter aloud. I changed nothing. I regret nothing.' : m.who === 'marjorie' ? `Marjorie: ${m.text}` : m.text;
}
// The brass plate under her chair says what she is doing, or how she feels about you.
const PLATE = { cheerful: 'Delighted', proud: 'Proud of you', smug: 'Knew it', suspicious: 'Suspicious', scandalized: 'Scandalized', disappointed: 'Disappointed', gentle: 'All heart' };
const plate = () => { const a = $('auntie'), c = a.classList; $('plate').textContent = c.contains('listening') ? 'All ears' : c.contains('talking') ? 'Speaking' : c.contains('thinking') ? 'Thinking' : PLATE[a.dataset.mood] || PLATE.cheerful; };
new MutationObserver(plate).observe($('auntie'), { attributes: true, attributeFilter: ['class', 'data-mood'] }); plate();
$('shh').onclick = () => { hush(); $('again').hidden = !lastSaid; };
let speaking = 0, reveal = null;                        // only the newest line may play
const hush = () => { speaking++; reveal?.(); player.pause(); $('auntie').classList.remove('talking'); };
const clip = async (id, n) => {
  const res = await fetch(`/api/speech/${id}/${n}`);
  if (res.status === 204) return null;
  if (!res.ok) throw new Error();
  return { parts: Number(res.headers.get('x-parts')) || 1, url: URL.createObjectURL(await res.blob()) };
};
// Her words appear as she starts to speak, or after a moment if her voice is slow.
async function say(m) {
  hush(); const mine = speaking;
  $('auntie').classList.add('thinking');
  const late = setTimeout(() => reveal?.(), 2500);
  const mineReveal = reveal = () => { clearTimeout(late); if (reveal === mineReveal) reveal = null; $('auntie').classList.remove('thinking'); show(m); };
  try {
    let now = clip(m.id, 0);
    for (let n = 0; now; n++) {
      const c = await now;
      if (mine !== speaking) return;                    // you started talking, or she moved on
      if (!c) return mineReveal();
      now = n + 1 < c.parts ? clip(m.id, n + 1) : null; now?.catch(() => {});
      player.src = c.url;
      const done = new Promise((ok, no) => { player.onended = ok; player.onerror = no; });
      await player.play();
      if (n === 0) mineReveal();
      await done; URL.revokeObjectURL(c.url);
    }
  } catch (e) {
    if (mine !== speaking) return;
    mineReveal(); $('error').textContent = "Her voice didn't come through, but you can read what she said.";
  } finally { if (mine === speaking) $('auntie').classList.remove('talking'); }
}
player.onplaying = () => { if (!player.src.startsWith('data:')) { $('auntie').classList.add('talking'); sway(); } };
player.onpause = () => { if (!player.ended) $('auntie').classList.remove('talking'); };
// Phones only allow sound that starts from a tap, so wake the player on one.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let awake = false;
function wake() { if (awake) return; awake = true; player.src = SILENCE; player.play().catch(() => {}); }

let lastHeard = '';
let asked = '';
function fix(text, note) { $('heard').textContent = note; $('misheard').hidden = true; $('text').value = text; setTimeout(() => $('text').focus()); }
async function turn(fn, label = 'Auntie is thinking...', quiet = false) {
  if (busy) return; let filler = null;
  busy = true; $('talkLabel').textContent = 'One moment'; wait(label); $('room').classList.add('working'); $('room').setAttribute('aria-busy', 'true'); showChanges(); $('confirm').hidden = true; $('error').textContent = ''; $('auntie').classList.add('thinking');
  document.querySelectorAll('#room button').forEach(b => { b.disabled = true; });
  try {
    // If she needs more than a moment, she says so out loud.
    const slow = quiet ? 0 : setTimeout(() => { const n = Math.floor(Math.random() * now.thinking.length); filler = say({ id: `quick-thinking-${n}`, text: now.thinking[n], mood: $('auntie').dataset.mood }); }, 900);
    let r; try { r = await fn(); } finally { clearTimeout(slow); }
    if (filler && (r?.message || r?.unsure)) await Promise.race([filler, new Promise(ok => setTimeout(ok, 1500))]);
    if (r?.unsure) {
      if (r.message) say(r.message);
      if (r.state) now = r.state;
      asked = r.heard;                                 // nothing is saved until you answer
      $('heard').textContent = `Did you say: "${asked}"`; $('misheard').hidden = true; $('text').value = '';
      $('confirm').hidden = false;
      return r;
    }
    if (r?.changes) { showChanges(r.changes); $('text').value = ''; }
    if (r?.heard) { $('heard').textContent = `You said: ${r.heard}`; lastHeard = r.heard; }
    $('misheard').hidden = !r?.heard;
    if (r?.message && !r.stats) say(r.message);
    if (r?.state) await render(r.state);
    if (!r?.message || r.stats) { unwait(); }
    return r;
  } catch (e) { $('error').textContent = e.message; if (e.heard && !$('text').value) $('text').value = e.heard; unwait(); }   // what you said out loud is not lost
  finally { busy = false; $('talkLabel').textContent = 'Tap to talk'; $('room').classList.remove('working'); $('room').removeAttribute('aria-busy'); if (!reveal) $('auntie').classList.remove('thinking'); document.querySelectorAll('#room button').forEach(b => { b.disabled = false; }); }
}

// ---- The landing page
const REACTS = { kept: ['proud', 'You did! Now that deserves a row of little telephones.'], excuse: ['suspicious', 'I am moving it, dear, but I am also raising an eyebrow.'], broken: ['scandalized', 'Right. Fetch me the neon yarn, and the googly eyes.'], again: ['disappointed', 'The wind. Again. Do you know, I believe I can spell that.'] };
let welcomed = false;
function welcome() {
  if (welcomed) return; welcomed = true;
  for (const id of ['heroFace', 'tryFace']) { const f = $('auntie').querySelector('.portrait').cloneNode(true); f.setAttribute('aria-label', 'Auntie Tinsel in her armchair, knitting'); $(id).replaceChildren(f); }
  $('door').querySelectorAll('[data-knit]').forEach(async box => { try { box.innerHTML = await sample(box.dataset.knit, box.parentNode.classList.contains('three') ? 110 : 560); } catch {} });
  answer('kept');
}
async function answer(kind) {
  const [mood, line] = REACTS[kind]; $('tryFace').dataset.mood = mood; $('tryPlate').textContent = PLATE[mood]; $('tryLine').textContent = line;
  $('door').querySelectorAll('[data-say]').forEach(b => b.setAttribute('aria-pressed', b.dataset.say === kind));
  try { $('tryKnit').innerHTML = await sample(kind, 560); } catch {}
}
$('door').addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) answer(b.dataset.say); });
// Meet Auntie: no passcode. A new visitor is given a sweater of their own, and
// a returning one finds theirs waiting.
let entering = false;
document.querySelectorAll('[data-meet]').forEach(b => { b.onclick = async () => {
  if (entering) return; entering = true; $('meetError').textContent = '';
  try { if ((await api('state')).locked) await post('guest'); await start(); scrollTo(0, 0); } catch (e) { $('meetError').textContent = e.message; } finally { entering = false; }
}; });
// The owner has no button: adding #owner to the address asks for the passcode. The passcode is what protects the sweater, not the address.
const knock = () => { if (location.hash === '#owner' && (!now || now.guest)) showDoor(true); };
addEventListener('hashchange', knock); $('knockbox').addEventListener('close', () => { if (location.hash === '#owner') history.replaceState(null, '', location.pathname); });
document.querySelectorAll('[data-watch]').forEach(b => { b.onclick = () => { $('knockbox').close(); tellStory(Number(b.dataset.watch)); }; });
$('knockClose').onclick = () => $('knockbox').close(); $('welcome').onclick = () => { hush(); showDoor(); remember(true); scrollTo(0, 0); };
$('knock').onsubmit = async e => {
  e.preventDefault(); $('doorError').textContent = '';
  try { await post('login', { passcode: $('code').value }); $('code').value = ''; $('knockbox').close(); await start(); scrollTo(0, 0); } catch (err) { $('doorError').textContent = err.message; }
};
$('type').onsubmit = async e => {
  e.preventDefault(); wake();
  const text = $('text').value.trim(); if (!text) return;
  const known = intent && text.startsWith(intent.start.replace(/ because $/, '')) ? intent : null; intent = null;
  const r = await tell(known ? { text, act: { id: known.id, outcome: known.outcome, due: known.due, excuse: text.slice(known.start.length - ' because '.length).replace(/^[\s,.;:]*(because)?\s*/i, '') } } : { text }); if (r && !r.unsure) $('text').value = '';
};
// Tells speech from the room it is in. Give it the loudness and the time; it answers 'waiting', 'speaking' or 'done'.
export function hearing(quiet, longest = 45000, memory = { hum: .004 }) {
  let voiced = 0, since = 0, last = 0, peak = 0;
  return (v, t) => {
    const bar = Math.max(.012, memory.hum * 3);
    if (!since) {
      if (v > bar) { if (++voiced >= 4) { since = last = t; peak = v; return 'speaking'; } } else { voiced = Math.max(0, voiced - 1); memory.hum = Math.min(.02, memory.hum * .95 + v * .05); }
      return 'waiting';
    }
    peak = Math.max(peak * .999, v); if (v > Math.max(bar * .7, peak * .25)) last = t;      // a phone turns the room up when you go quiet, so quiet is judged against your own voice
    return t - last > quiet || t - since > longest ? 'done' : 'speaking';
  };
}
export const loudness = wave => Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length);
$('talk').onclick = async () => {
  if (recorder?.state === 'recording') { const r = recorder; setTimeout(() => r.state === 'recording' && r.stop(), 350); return; }  // keep the last word
  wake(); hush(); $('error').textContent = '';
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia(MIC); }
  catch (e) { $('error').textContent = e.name === 'NotFoundError' ? "I can't find a microphone. You can type to me instead." : "I can't hear you. Allow the microphone in your browser's address bar, or type to me instead."; return; }
  const chunks = []; recorder = new MediaRecorder(stream, { audioBitsPerSecond: 128000 });
  recorder.ondataavailable = e => chunks.push(e.data);
  // Shows that the microphone really hears you.
  let ears, beat;
  try {
    ears = new AudioContext(); const meter = ears.createAnalyser(), wave = new Uint8Array(meter.fftSize = 512), sound = new Float32Array(1024), follow = hearing(1800, 58000), mine = recorder; meter.fftSize = 1024;
    ears.createMediaStreamSource(stream).connect(meter);
    beat = setInterval(() => { meter.getByteTimeDomainData(wave); level = Math.min(1, Math.max(...wave.map(v => Math.abs(v - 128))) / 50); for (const id of ['talk', 'auntie']) $(id).style.setProperty('--level', level.toFixed(2));
      // When you stop talking, she stops listening. A tap still ends it sooner.
      meter.getFloatTimeDomainData(sound); const state = follow(loudness(sound), performance.now());
      if (state === 'speaking' && $('talkLabel').textContent !== 'I can hear you') $('talkLabel').textContent = 'I can hear you';
      if (state === 'done' && mine.state === 'recording') mine.stop(); }, 50);
  } catch {}                                          // the meter is a nicety; recording is not
  const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 60000), began = Date.now();
  const tell = () => { const t = Math.floor((Date.now() - began) / 1000); $('clock').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, ticking = setInterval(tell, 500); tell();
  let dropped = false; const stopKey = e => { if (e.key === 'Escape') $('cancel').click(); };
  $('cancel').onclick = () => { dropped = true; recorder.stop(); }; addEventListener('keydown', stopKey);
  recorder.onstop = () => {
    $('cancel').hidden = true; $('type').hidden = false; removeEventListener('keydown', stopKey);
    clearTimeout(limit); clearInterval(beat); clearInterval(ticking); $('clock').hidden = true; $('auntie').classList.remove('listening'); ears?.close(); stream.getTracks().forEach(t => t.stop());
    level = 0; $('dock').classList.remove('live'); $('talk').setAttribute('aria-pressed', 'false'); 
    if (dropped) { unwait(); $('talkLabel').textContent = 'Tap to talk'; $('talk').focus({ preventScroll: true }); return; }
    const type = recorder.mimeType || 'audio/webm';
    turn(() => api('voice', { method: 'POST', headers: { 'content-type': type }, body: new Blob(chunks, { type }) }), 'Listening back to you...').then(react);
  };
  recorder.start(); $('talk').setAttribute('aria-pressed', 'true'); $('talkLabel').textContent = "Just talk, I'll hear when you stop"; $('cancel').hidden = false; $('type').hidden = true; $('dock').classList.add('live'); $('confirm').hidden = true; $('clock').hidden = false; $('auntie').classList.add('listening'); wait("I'm listening, dear. Take your time."); sway();
};
$('voicemail').onclick = async () => { wake(); const m = unread[0]; say(m); try { await render(await post('read', { id: m.id })); } catch (e) { $('error').textContent = e.message; } };
$('yes').onclick = () => { wake(); tell({ text: 'yes' }); };
$('no').onclick = () => { hush(); $('confirm').hidden = true; fix(asked, 'Type what you really said, then press Tell her. Or tap the yarn and say it again.'); };
$('misheard').onclick = () => { hush(); const said = lastHeard; turn(async () => { const r = await post('undo'); show({ mood: 'gentle', text: 'Oh! My hearing aid was whistling. What did you really say, dear?' }); return r; }).then(r => { if (r) fix(said, 'Taken back. Correct it below, then press Tell her.'); }); };
$('call').onclick = () => { wake(); turn(async () => { const r = await post('nag'); if (!r.message) $('error').textContent = 'Nothing new to nag you about. She is almost disappointed.'; return { state: r.state }; }, 'Auntie is dialling...', true); };
$('skip').onclick = () => turn(async () => { await render(await post('skip-day')); return { state: (await post('nag')).state }; }, 'Turning the calendar...', true);

// ---- The ribbon across the top: practice, the made-up week, or a calendar left ahead.
function ribbon(s) {
  const ahead = !telling && s.ahead > 0, on = Boolean(telling || s.practice || ahead);
  $('ribbon').hidden = !on; $('skip').hidden = !s.practice || Boolean(telling); $('ribbonNext').hidden = !telling || telling.over;
  if (!on) return;
  $('ribbonText').textContent = telling ? `A made-up week. ${telling.label}` : s.practice ? `Practice sweater. ${s.skipped ? `Pretending it is ${nice(s.today)}.` : 'Your real one is safe.'}` : `Auntie's calendar is ${s.ahead} ${s.ahead === 1 ? 'day' : 'days'} ahead.`;
  $('skip').textContent = `Pretend it's ${nice(after(s.today)).split(',')[0]}`;
  $('ribbonEnd').textContent = telling ? telling.over ? 'Your turn' : 'Leave' : s.practice ? 'Back to my real one' : 'Back to today';
  $('ribbonEnd').onclick = telling ? endStory : () => turn(async () => ({ state: await (s.practice ? practise(false) : post('today')) }), 'Just a moment, dear.', true).then(settle);
}
async function practise(on) { drawn = null; done = null; scraps.clear(); lastSaid = null; finishedShown = FEW; return post('practice', { on }); }
const settle = () => { const last = now.messages.filter(m => m.role === 'auntie' && !m.unread).at(-1); showChanges(); $('heard').textContent = ''; $('misheard').hidden = true; last ? show(last) : hello(); };
$('practise').onclick = () => turn(async () => ({ state: await practise(true) }), 'Fetching a spare sweater...', true).then(() => { settle(); scrollTo(0, 0); });

// ---- A made-up week, for anyone deciding whether to let her in.
let telling = null;
async function tellStory(from = 0) {
  if (busy || telling) return; wake();
  let tale; try { const res = await fetch('/story.json'); if (!res.ok) throw 0; tale = await res.json(); } catch { if ($('room').hidden) showDoor(true); ($('room').hidden ? $('doorError') : $('error')).textContent = 'The story would not load. Try again.'; return; }
  const me = telling = { label: 'How it works', over: false, home: !$('room').hidden, back: scrollY, next: () => {} };
  const nap = ms => new Promise(ok => { const t = setTimeout(ok, ms); me.next = () => { clearTimeout(t); ok(); }; });
  document.body.classList.add('story'); $('drawer').open = false; $('chat').inert = $('ledger').inert = $('wardrobe').inert = true;
  now = null; drawn = null; done = null; showChanges(); $('heard').textContent = ''; $('error').textContent = ''; $('confirm').hidden = true; $('misheard').hidden = true;
  show({ mood: 'cheerful', text: '' }); await render(from ? tale.steps[from - 1].state : tale.first); scrollTo(0, 0); $('ribbonNext').focus({ preventScroll: true });
  for (const [i, s] of tale.steps.entries()) {
    if (telling !== me) return; if (i < from) continue;
    me.label = s.label; me.over = i === tale.steps.length - 1; ribbon(tale.first); showChanges();
    $('heard').textContent = s.you ? `You say: ${s.you}` : s.voicemail ? 'She leaves a voicemail:' : '';
    if (s.you) { wait('Listening...'); await nap(1500); if (telling !== me) return; }
    const spoken = say(s.message).catch(() => {}), least = nap(Math.max(2600, s.message.text.length * 58));
    await render(s.state); showChanges(s.changes);
    await Promise.race([Promise.all([spoken, least]), new Promise(ok => { const skip = me.next; me.next = () => { skip(); ok(); }; })]);
    if (telling === me && !me.over) await nap(500);
  }
}
$('ribbonNext').onclick = () => { hush(); telling?.next(); };
async function endStory() {
  const home = telling?.home, back = telling?.back || 0; telling = null; hush(); document.body.classList.remove('story');
  $('chat').inert = $('ledger').inert = $('wardrobe').inert = false; $('ribbon').hidden = true; now = drawn = done = null; lastSaid = null; showChanges(); $('heard').textContent = '';
  if (home) return start(); showDoor(); scrollTo(0, back);
}
$('watch').onclick = $('replayStory').onclick = () => tellStory();

// ---- Hearing test: your real voice, compared word for word.
let earLines = [], earAt = 0, earRec = null, earLog = [];
function earShow() {
  const done = earAt >= earLines.length;
  $('earLine').textContent = done ? '' : `${earAt + 1} of ${earLines.length}: "${earLines[earAt]}"`; $('earGo').hidden = done; $('earGo').textContent = 'Start reading'; $('earCopy').hidden = !earLog.length;
  const right = earLog.filter(x => x.right).length, asks = earLog.filter(x => !x.right && x.unsure).length;
  $('earScore').textContent = done ? `She heard ${right} of ${earLines.length} exactly.${asks ? ` She would have asked about ${asks}.` : ''}` : '';
}
$('ears').onclick = async () => { try { earLines = (await api('hearing')).lines; earAt = 0; earLog = []; $('earList').replaceChildren(); $('earError').textContent = ''; earShow(); $('earbox').showModal(); } catch (e) { $('error').textContent = e.message; } };
$('earGo').onclick = async () => {
  if (earRec?.state === 'recording') { const x = earRec; setTimeout(() => x.state === 'recording' && x.stop(), 350); return; }
  hush(); $('earError').textContent = '';
  let stream; try { stream = await navigator.mediaDevices.getUserMedia(MIC); } catch { $('earError').textContent = 'Allow the microphone in your browser first.'; return; }
  const chunks = [], line = earAt; earRec = new MediaRecorder(stream, { audioBitsPerSecond: 128000 }); earRec.ondataavailable = e => chunks.push(e.data);
  const limit = setTimeout(() => earRec.state === 'recording' && earRec.stop(), 20000);
  earRec.onstop = async () => {
    clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); if (!$('earbox').open) return;
    $('earGo').disabled = true; $('earGo').textContent = 'Listening back...';
    const type = earRec.mimeType || 'audio/webm';
    try {
      const x = await api('hearing', { method: 'POST', headers: { 'content-type': type, 'x-line': String(line) }, body: new Blob(chunks, { type }) });
      earLog.push(x); const li = el('li'); li.append(el('b', '', x.right ? 'Heard you perfectly' : x.unsure ? 'Not sure, so she would ask' : 'Heard it differently'), x.heard || '(nothing)'); $('earList').append(li); earAt++;
    } catch (e) { $('earError').textContent = e.message; }
    $('earGo').disabled = false; earShow();
  };
  earRec.start(); $('earGo').textContent = 'Done reading';
};
$('earClose').onclick = () => $('earbox').close(); $('earbox').onclose = () => { if (earRec?.state === 'recording') earRec.stop(); };
$('earCopy').onclick = async () => { const text = earLog.map(x => `${x.right ? 'RIGHT ' : x.unsure ? 'ASKED ' : 'WRONG '} said: ${x.want} | heard: ${x.heard || '(nothing)'}${x.also ? ` | second ear: ${x.also}` : ''}`).join('\n'); try { await navigator.clipboard.writeText(text); $('earCopy').textContent = 'Copied'; } catch { $('earError').textContent = 'Copying is blocked. Select the results and copy them.'; } setTimeout(() => { $('earCopy').textContent = 'Copy results'; }, 2000); };
let sure = 0;
$('reset').onclick = async () => {
  if (Date.now() - sure > 4000) { sure = Date.now(); $('reset').textContent = 'Erase everything? Tap again'; setTimeout(() => { $('reset').textContent = 'Start over'; }, 4000); return; }
  sure = 0; await turn(async () => ({ state: await post('reset') })); finishedShown = FEW; scraps.clear(); hello();
};
// On a phone, a smaller ball of yarn follows you down the page.
$('dock').onclick = () => $('talk').click();
// The fire and the lights rest while nobody can see them.
const rest = new IntersectionObserver(all => all.forEach(e => e.target.classList.toggle('still', !e.isIntersecting)));
for (const id of ['hearth', 'woods']) rest.observe($(id));
new IntersectionObserver(([e]) => { $('dock').hidden = $('room').hidden || !narrow.matches || e.isIntersecting; }).observe($('talk'));
$('hints').onclick = e => { if (e.target.tagName === 'BUTTON' && e.target.id !== 'watch') draft(e.target.textContent); };
let lastToast;
$('toast').onclick = async () => {
  wake(); const r = await turn(() => post('toast'), 'Auntie is pouring a sherry...', true);
  if (!r) return;
  lastToast = r.message; const s = r.stats;
  $('speechDates').textContent = `${nice(s.from)} to ${nice(s.to)}. Sweater: ${s.ugliness}% ugly.`;
  $('speechStats').replaceChildren(...[[s.kept, 'kept'], [s.broken, 'broken'], [s.postponed, 'postponed']].map(([n, w], i) => { const li = el('li'), row = now.rows.findLast(r => r.kind === ['kept', 'broken', 'excuse'][i] && drawn.rows.has(r.id)); li.innerHTML = row ? swatch(row.id, 220) : cut(drawn.at.at(-1), '', 220); li.append(el('b', '', n), ` ${w}`); return li; }));
  $('speechText').textContent = r.message.text; $('speech').showModal(); say(r.message);
};
$('speechAgain').onclick = () => { wake(); say(lastToast); }; $('speechSave').onclick = () => $('save').click();
const VERDICTS = [[0, 'An angel. Auntie is suspicious.'], [1, 'Nearly respectable.'], [30, 'Charming, with incidents.'], [50, 'A rascal in fine wool.'], [75, 'Do not wear near the vicar.'], [100, 'A crime against sheep.']], verdict = n => VERDICTS.findLast(v => n >= v[0])[1];
// A square-ish card for posting. It shows counts only, never your promises.
// Auntie as she looks right now, for the share card.
async function portrait() {
  const live = $('auntie').querySelector('.portrait'), copy = live.cloneNode(true), a = [...live.querySelectorAll('*')], b = [...copy.querySelectorAll('*')];
  const keep = ['stroke', 'strokeWidth', 'strokeLinejoin', 'paintOrder', 'transform', 'transformOrigin', 'transformBox', 'fill', 'opacity'];
  a.forEach((e, i) => { const c = getComputedStyle(e); if (c.display === 'none') b[i].remove(); else for (const k of keep) b[i].style[k] = c[k]; });
  copy.setAttribute('width', 640); copy.setAttribute('height', 600); copy.setAttribute('xmlns', NS);
  const img = new Image(); img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' })); await img.decode(); return img;
}
$('cardClose').onclick = () => $('cardbox').close();
$('save').onclick = async () => {
  try {
    const text = await (await fetch('/api/sweater.svg?n=' + shown)).text(), s = now.sweaters.find(w => w.n === shown);
    const [, , w, h] = text.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const img = new Image(); img.src = URL.createObjectURL(new Blob([text.replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' }));
    await img.decode(); await Promise.all(['90px "Bagel Fat One"', '700 40px "Atkinson Hyperlegible"'].map(f => document.fonts.load(f))).catch(() => {});
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 1350;
    const sky = x.createLinearGradient(0, 0, 0, 1350); [[0, '#fffaf0'], [.3, '#dcdcff'], [.68, '#b3aff3'], [.88, '#e3bfe0'], [1, '#ffcdb0']].forEach(([at, c]) => sky.addColorStop(at, c)); x.fillStyle = sky; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#ffffffcc'; for (let i = 0; i < 70; i++) { x.beginPath(); x.arc((i * 397) % 1080, (i * 613) % 1350, 3 + i % 6, 0, 7); x.fill(); }
    const write = (t, y, font, color) => { x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, 540, y, 980); };
    const big = '"Bagel Fat One",Georgia,serif', small = '"Atkinson Hyperlegible",Verdana,sans-serif';
    write('Knitted by Auntie Tinsel', 100, `74px ${big}`, '#b3263a'); write(s.design, 150, `700 36px ${small}`, '#1c1440');
    const k = Math.min(1060 / w, 790 / h); x.drawImage(img, 540 - w * k / 2, 168 + (790 - h * k) / 2, w * k, h * k);
    x.drawImage(await portrait(), 40, 962, 370, 347);
    x.fillStyle = '#f8edd8'; x.beginPath(); x.roundRect(430, 990, 600, 290, 32); x.fill(); x.beginPath(); x.moveTo(432, 1110); x.lineTo(396, 1135); x.lineTo(432, 1160); x.fill();
    x.strokeStyle = '#1c1440'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); x.roundRect(430, 990, 600, 290, 32); x.stroke();
    const { kept, broken, excuse } = s.counts;
    const said = (t, y, font, color) => { x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, 730, y, 550); }, settled = kept + broken + excuse;
    said(settled ? `${s.ugliness}% ugly` : 'Barely begun', 1100, `92px ${big}`, '#b3263a');
    said(s.title ? `“${s.title}”` : settled ? verdict(s.ugliness) : 'Auntie is watching.', 1172, `700 38px ${small}`, '#2b1d1a');
    said([[kept, 'kept'], [broken, 'broken'], [excuse, 'postponed']].filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(', ') || 'First row on the needles', 1230, `34px ${small}`, '#2b1d1a');
    const pic = await new Promise(ok => c.toBlob(ok, 'image/png')), url = URL.createObjectURL(pic), file = new File([pic], 'my-tinsel-sweater.png', { type: 'image/png' });
    $('cardPic').src = url; $('cardSave').href = url; $('cardShare').hidden = !navigator.canShare?.({ files: [file] });
    $('cardShare').onclick = () => navigator.share({ files: [file], title: 'Knitted by Auntie Tinsel' }).catch(() => {});
    await $('cardPic').decode(); $('speech').close(); $('cardbox').showModal(); sfx('kept');
  } catch { $('error').textContent = 'The picture would not come out. Try again.'; }
};
$('log').onclick = () => {
  let day = ''; const items = [];
  for (const m of now.messages) {
    if (m.day !== day) { day = m.day; items.push(el('li', 'date', day === now.today ? 'Today' : nice(day))); }
    const li = el('li', m.role); if (m.voicemail || m.toast || m.letter || m.who) li.append(el('small', '', m.who ? 'Marjorie' : m.toast ? 'Christmas toast' : m.letter ? 'Christmas letter' : 'Voicemail')); li.append(m.text); items.push(li);
  }
  $('logList').replaceChildren(...(items.length ? items : [el('li', 'auntie', 'Nothing yet. Say hello, dear.')]));
  $('logbox').showModal(); $('logbox').scrollTop = $('logbox').scrollHeight;
};
$('logClose').onclick = () => $('logbox').close();
$('voices').onclick = () => { showVoices(); $('voicebox').showModal(); };
$('voiceClose').onclick = () => $('voicebox').close(); $('voicebox').onclose = hush;
function showVoices() {
  $('voiceError').textContent = '';
  $('voiceList').replaceChildren(...now.voices.map(v => {
    const li = el('li'), name = el('span'), on = v.id === now.voice; name.append(el('b', '', v.name), v.about);
    const hear = el('button', 'quiet', 'Listen'), pick = el('button', '', on ? 'Using' : 'Use'); pick.disabled = on;
    hear.setAttribute('aria-label', `Listen to ${v.name}`); pick.setAttribute('aria-label', `${on ? 'Using' : 'Use'} ${v.name}`);
    hear.onclick = async () => {
      wake(); hush(); const mine = speaking; hear.disabled = true;
      try { const res = await fetch('/api/voice-sample/' + v.id); if (!res.ok) throw 0; if (res.status !== 204) { const b = await res.blob(); if (mine === speaking) { player.src = URL.createObjectURL(b); await player.play(); } } }
      catch { if (mine === speaking) $('voiceError').textContent = "That voice didn't come through. Try again."; } finally { hear.disabled = false; }
    };
    pick.onclick = async () => { try { await render(await post('set-voice', { voice: v.id })); showVoices(); } catch (e) { $('voiceError').textContent = e.message; } };
    li.append(name, hear, pick); return li;
  }));
}
function hello() { showChanges(); $('heard').textContent = ''; $('misheard').hidden = true; show({ mood: 'cheerful', text: "There you are! Now, what are you promising me you'll do?" }); }
async function start(ask) {
  const s = await api('state');
  if (s.locked) return showDoor(ask);
  await render(s);
  const last = s.messages.filter(m => m.role === 'auntie' && !m.unread).at(-1);
  last ? show(last) : hello();
}
let knownHere = false; try { knownHere = localStorage.getItem('auntie-in') === '1'; } catch {}
if (!knownHere) showDoor();                             // visitors see the landing page at once
start().catch(e => { if ($('room').hidden) { showDoor(); $('meetError').textContent = e.message; } }).then(knock);
setInterval(async () => { if (!busy && !telling && !document.querySelector('dialog[open]') && recorder?.state !== 'recording' && !$('room').hidden) try { const s = await api('state'); if (s.locked) showDoor(); else await render(s); } catch {} }, 60000);

// What public/extras.js needs. `now` is a live view of the last state drawn.
export { $, el, api, post, player, render, say, hush, wake, wait, unwait, turn, react, sway, nice, verdict, now, shown, telling, busy, MIC };
export const loud = v => { level = v; for (const id of ['talk', 'auntie']) $(id).style.setProperty('--level', v.toFixed(2)); };
