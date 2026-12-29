const $ = id => document.getElementById(id);
const player = new Audio();
let recorder, busy = false, rowsShown = -1, unread = [];

async function api(path, opts = {}) {
  const res = await fetch('/api/' + path, { ...opts, headers: { 'x-auntie': '1', ...opts.headers } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'login') showDoor();
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}
const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data || {}) });

function showDoor() { $('room').hidden = true; $('door').hidden = false; $('code').focus(); }
const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

async function render(s) {
  $('door').hidden = true; $('room').hidden = false;
  $('day').textContent = nice(s.today);
  $('skip').hidden = !s.demo;
  const items = [...s.promises.filter(p => p.status === 'open').sort((a, b) => a.due.localeCompare(b.due)), ...s.promises.filter(p => p.status !== 'open').slice(-5).reverse()];
  $('promises').replaceChildren(...items.map(p => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span');
    li.className = p.status; a.textContent = p.text;
    const late = p.status === 'open' && p.due < s.today;
    b.textContent = p.status !== 'open' ? (p.status === 'kept' ? 'Kept' : 'Broken') : late ? 'Overdue' : p.due === s.today ? 'Due today' : nice(p.due);
    if (late) b.className = 'late';
    li.append(a, b); return li;
  }));
  if (!items.length) { const li = document.createElement('li'); li.textContent = 'Nothing yet. She finds that suspicious.'; $('promises').append(li); }
  $('score').textContent = s.ugliness + '%';
  const { kept, broken, excuse } = s.counts;
  $('tally').textContent = s.rows ? `${kept} kept, ${broken} broken, ${excuse} postponed` : 'Plain wool so far. Make a promise and see what happens to it.';
  unread = s.messages.filter(m => m.unread); $('voicemail').hidden = !unread.length;
  if (rowsShown !== s.rows) {
    const svg = await (await fetch('/api/sweater.svg')).text();
    $('sweater').innerHTML = svg;                       // our own server-drawn SVG, text escaped there
    $('sweater').classList.toggle('new-row', rowsShown >= 0);
    rowsShown = s.rows;
  }
}

function show(m) { $('auntie').dataset.mood = m.mood || 'cheerful'; $('caption').textContent = m.text; }
async function say(m) {
  show(m);
  try {
    const res = await fetch('/api/speech/' + m.id);
    if (res.status === 204) return;
    if (!res.ok) throw new Error();
    player.src = URL.createObjectURL(await res.blob());
    await player.play();
  } catch { $('error').textContent = "Her voice didn't come through, but you can read what she said."; }
}
player.onplaying = () => $('auntie').classList.add('talking');
player.onpause = player.onended = () => $('auntie').classList.remove('talking');
// Phones only allow sound that starts from a tap, so wake the player on one.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let awake = false;
function wake() { if (awake) return; awake = true; player.src = SILENCE; player.play().catch(() => {}); }

let lastHeard = '';
function fix(text, note) { $('heard').textContent = note; $('misheard').hidden = true; $('text').value = text; setTimeout(() => $('text').focus()); }
async function turn(fn) {
  if (busy) return;
  busy = true; $('error').textContent = ''; $('auntie').classList.add('thinking');
  document.querySelectorAll('#room button').forEach(b => { b.disabled = true; });
  try {
    const r = await fn();
    if (r?.unsure) { fix(r.heard, "Did I hear that right? Fix anything that's wrong, then press Tell her."); return r; }
    if (r?.heard) { $('heard').textContent = `You said: ${r.heard}`; lastHeard = r.heard; }
    $('misheard').hidden = !r?.heard;
    if (r?.state) await render(r.state);
    if (r?.message) say(r.message);
    return r;
  } catch (e) { $('error').textContent = e.message; }
  finally { busy = false; $('auntie').classList.remove('thinking'); document.querySelectorAll('#room button').forEach(b => { b.disabled = false; }); }
}

$('door').onsubmit = async e => {
  e.preventDefault(); $('doorError').textContent = '';
  try { await post('login', { passcode: $('code').value }); $('code').value = ''; await start(); } catch (err) { $('doorError').textContent = err.message; }
};
$('type').onsubmit = async e => {
  e.preventDefault(); wake();
  const text = $('text').value.trim(); if (!text) return;
  const r = await turn(() => post('say', { text })); if (r) $('text').value = '';
};
$('talk').onclick = async () => {
  if (recorder?.state === 'recording') { const r = recorder; setTimeout(() => r.state === 'recording' && r.stop(), 350); return; }  // keep the last word
  wake(); player.pause(); $('error').textContent = '';
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch { $('error').textContent = "I can't hear you. Allow the microphone, or type to me below."; return; }
  const chunks = []; recorder = new MediaRecorder(stream, { audioBitsPerSecond: 128000 });
  recorder.ondataavailable = e => chunks.push(e.data);
  const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 60000);
  recorder.onstop = () => {
    clearTimeout(limit); stream.getTracks().forEach(t => t.stop());
    $('talk').setAttribute('aria-pressed', 'false'); $('talkLabel').textContent = 'Tap to talk';
    const type = recorder.mimeType || 'audio/webm';
    turn(() => api('voice', { method: 'POST', headers: { 'content-type': type }, body: new Blob(chunks, { type }) }));
  };
  recorder.start(); $('talk').setAttribute('aria-pressed', 'true'); $('talkLabel').textContent = 'Tap when done';
};
$('voicemail').onclick = async () => { wake(); const m = unread.at(-1); await render(await post('read')); say(m); };
$('misheard').onclick = () => { player.pause(); const said = lastHeard; turn(async () => { const r = await post('undo'); show({ mood: 'gentle', text: 'Oh! My hearing aid was whistling. What did you really say, dear?' }); return r; }).then(r => { if (r) fix(said, 'Taken back. Correct it below, then press Tell her.'); }); };
$('call').onclick = () => { wake(); turn(async () => { const r = await post('nag'); if (!r.message) $('error').textContent = 'Nothing new to nag you about. She is almost disappointed.'; return { state: r.state }; }); };
$('skip').onclick = () => turn(async () => { await post('skip-day'); return { state: (await post('nag')).state }; });
let sure = 0;
$('reset').onclick = async () => {
  if (Date.now() - sure > 4000) { sure = Date.now(); $('reset').textContent = 'Erase everything? Tap again'; setTimeout(() => { $('reset').textContent = 'Start over'; }, 4000); return; }
  sure = 0; await turn(async () => ({ state: await post('reset') })); hello();
};
$('save').onclick = async () => {
  const text = await (await fetch('/api/sweater.svg')).text();
  const [, , w, h] = text.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const img = new Image(); img.src = URL.createObjectURL(new Blob([text.replace('<svg ', `<svg width="${w}" height="${h}" `)], { type: 'image/svg+xml' }));
  await img.decode();
  const c = document.createElement('canvas'); c.width = w * 1.5; c.height = h * 1.5;
  const x = c.getContext('2d'); x.fillStyle = '#123b30'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-tinsel-sweater.png'; a.click(); });
};
function hello() { $('heard').textContent = ''; $('misheard').hidden = true; show({ mood: 'cheerful', text: "There you are! Now, what are you promising me you'll do?" }); }
async function start() {
  const s = await api('state');
  await render(s);
  const last = s.messages.filter(m => m.role === 'auntie' && !m.unread).at(-1);
  last ? show(last) : hello();
}
start().catch(e => { if ($('door').hidden) { showDoor(); $('doorError').textContent = e.message; } });
setInterval(async () => { if (!busy && !$('room').hidden && !document.hidden) try { await render(await api('state')); } catch {} }, 60000);
