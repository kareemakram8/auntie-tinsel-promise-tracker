// Talking to her: tap the yarn once, then simply talk. She hears when you stop, answers, and listens again.
// Say goodbye, tap the yarn, or say nothing for a little while, and her ears close.
// Nothing leaves this device until somebody speaks, and her ears close while she talks.
import { $, api, player, say, hush, wake, unwait, turn, react, sway, now, busy, telling, loud, hearing, loudness, MIC } from './app.js';

const NOTE = $('handsNote').textContent, QUIET = 1500, LONGEST = 45000, FRESH = 8000, IDLE = 15000;   // milliseconds
let on = null;                                          // { stream, room, meter, lock }
const nap = ms => new Promise(ok => setTimeout(ok, ms));
const chime = (...notes) => { try { const c = on.room; notes.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .1; o.frequency.value = f; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .17); }); } catch {} };
const talking = () => busy || /\b(talking|thinking)\b/.test($('auntie').className) || !player.paused;
// She has truly finished: nothing playing and nothing on its way.
async function settled(me) { for (let calm = 0; calm < 3 && on === me;) { await nap(100); calm = talking() || document.querySelector('dialog[open]') ? 0 : calm + 1; } }

// Waits for a voice, then for it to stop. Gives back the recording, or null if nobody spoke.
async function hear(me) {
  const chunks = [], rec = new MediaRecorder(me.stream, { audioBitsPerSecond: 128000 }), wave = new Float32Array(me.meter.fftSize), began = performance.now();
  rec.ondataavailable = e => chunks.push(e.data); const over = new Promise(ok => { rec.onstop = ok; });
  rec.start(); const follow = hearing(QUIET, LONGEST, me); let spoke = false;
  me.spoke = me.enough = false;
  while (on === me && !busy) {
    await nap(50); me.meter.getFloatTimeDomainData(wave);
    const t = performance.now(), v = loudness(wave), state = follow(v, t); loud(Math.min(.55, v * 5));
    if (state === 'speaking' && !spoke) { me.spoke = spoke = true; $('talkLabel').textContent = 'I can hear you'; }
    if (me.enough) { await nap(300); break; }             // you tapped: keep the last word, then stop
    if (state === 'done' || (!spoke && t - began > FRESH)) break;
  }
  me.spoke = false; loud(0); if (rec.state === 'recording') rec.stop(); await over;
  return spoke && on === me ? new Blob(chunks, { type: rec.mimeType || 'audio/webm' }) : null;
}
const ears = (me, open) => { me.stream.getTracks().forEach(t => { t.enabled = open; }); $('auntie').classList.toggle('listening', open); $('talk').setAttribute('aria-pressed', open); $('dock').classList.toggle('live', open); $('cancel').hidden = !open; if (open) { $('talkLabel').textContent = "I'm listening, just talk"; sway(); } else loud(0); };

async function listen(me) {
  // She explains herself the first time only. After that a tap goes straight to listening.
  let known = true; try { known = localStorage.getItem('auntie-ears') === '1'; localStorage.setItem('auntie-ears', '1'); } catch {}
  if (!known) await say(now.lines.hands).catch(() => {}); let lastWord = performance.now(), lost = 0;
  while (on === me) {
    await settled(me); if (on !== me) return;
    ears(me, true); chime(660, 880); await nap(150); let clip = null;
    while (on === me && !clip && !busy && !document.querySelector('dialog[open]')) { clip = await hear(me); if (!clip && performance.now() - lastWord > IDLE) { chime(520, 390); await nap(250); return stop('', 'I closed my ears, dear. Tap the yarn when you want me.'); } }
    if (on !== me) return; ears(me, false); if (!clip) continue;       // you typed or tapped something instead
    chime(520); let bye = false;
    const r = await turn(() => api('voice', { method: 'POST', headers: { 'content-type': clip.type }, body: clip }), 'Listening back to you...');
    if (on !== me) return; lastWord = performance.now();
    $('talkLabel').textContent = 'Tap to stop';
    if (r) { lost = 0; bye = r.asked === 'bye' || r.bye; await react(r); }
    else if (++lost >= 3) return stop('I cannot hear you properly just now, so I switched my ears off. You can type to me instead.');
    else await say(/make that out|empty/.test($('error').textContent) ? now.lines.huh : now.lines.oops).catch(() => {});
    if (bye) { await settled(me); if (r.bye) await say(now.lines.bye).catch(() => {}); return stop(); }
  }
}
export function stop(why = '', note = NOTE) {
  const me = on; if (!me) return; on = null;
  me.stream.getTracks().forEach(t => t.stop()); me.room.close().catch(() => {}); me.lock?.release().catch(() => {});
  loud(0); $('auntie').classList.remove('listening'); $('dock').classList.remove('live'); document.body.classList.remove('free');
  $('talk').setAttribute('aria-pressed', 'false'); $('cancel').hidden = true; $('handsNote').textContent = note;
  if (!busy) { $('talkLabel').textContent = 'Tap to talk'; unwait(); }
  if (why) $('error').textContent = why;
}
async function start() {
  if (on || busy || telling) return; wake(); hush(); $('error').textContent = '';
  let stream; try { stream = await navigator.mediaDevices.getUserMedia(MIC); }
  catch (e) { $('error').textContent = e.name === 'NotFoundError' ? "I can't find a microphone. You can type to me instead." : "I can't hear you. Allow the microphone in your browser's address bar, or type to me instead."; return; }
  const room = new AudioContext(), meter = room.createAnalyser(); room.resume().catch(() => {}); meter.fftSize = 1024; room.createMediaStreamSource(stream).connect(meter);
  const me = on = { stream, room, meter, hum: .004, lock: null }; ears(me, false); $('talkLabel').textContent = 'Tap to stop';
  stream.getAudioTracks()[0].onended = () => on === me && stop('The microphone was unplugged.');
  document.body.classList.add('free'); 
  $('handsNote').textContent = 'Try: “What have I promised?” “What does my sweater look like?” “Take that back.” “Goodbye, Auntie.”';
  navigator.wakeLock?.request('screen').then(l => { on === me ? me.lock = l : l.release(); }).catch(() => {});
  listen(me).catch(e => { console.error(e); if (on === me) stop('Something went wrong with my ears. Tap the yarn to try again.'); });
}
// While she is hearing you, a tap means "that is all I wanted to say". Any other time it means stop.
$('talk').onclick = () => { if (!on) return start(); if (on.spoke) { on.enough = true; return; } hush(); stop(); };
$('cancel').onclick = () => { hush(); stop(); $('talk').focus({ preventScroll: true }); };
addEventListener('keydown', e => { if (on && e.key === 'Escape') { hush(); stop(); } });
document.addEventListener('visibilitychange', () => { if (on && document.hidden) stop('I switched my ears off while you were away.'); });
