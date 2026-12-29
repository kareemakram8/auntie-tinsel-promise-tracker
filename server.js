import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './lib/config.js';
import { Store, clean } from './lib/store.js';
import { hear, nag, toast } from './lib/auntie.js';
import { listen, speak } from './lib/voice.js';
import { sweater, ugliness, tally } from './lib/sweater.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const FILES = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'] };
class Oops extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export function createServer(cfg) {
  if (!cfg.passcode) throw new Error('No passcode set. Run setup.sh, or set PASSCODE.');
  const store = new Store(cfg.dataDir, cfg.timezone);
  const mac = v => crypto.createHmac('sha256', cfg.secret).update(v).digest('hex');
  const same = (a, b) => crypto.timingSafeEqual(Buffer.from(mac(a)), Buffer.from(mac(b)));
  const session = mac('session:' + cfg.passcode);
  const authed = req => (req.headers.cookie || '').split(/;\s*/).some(c => c.startsWith('auntie=') && same(c.slice(7), session));
  let fails = [];                                  // recent wrong passcodes, all visitors
  const audio = new Map();                         // message id -> mp3
  let queue = Promise.resolve();                   // one conversation turn at a time
  let before = null;                               // { was, last }: memory before the last turn, for undo
  const inTurn = fn => (queue = queue.then(fn, fn));

  const state = () => {
    const s = store.read();
    return { today: store.today(s), demo: cfg.demo, mock: cfg.mock, promises: s.promises, facts: s.facts, messages: s.messages.slice(-40), rows: s.rows, ugliness: ugliness(s.rows), counts: tally(s.rows) };
  };
  const spend = () => { if (!store.spend(cfg.dailyLimit)) throw new Oops(429, "Auntie has talked herself hoarse for today. She'll be back tomorrow."); };

  const converse = async (text, spoken) => {
    const was = store.read(), out = await hear(cfg, store, text, spoken);
    if (out.unclear) { before = null; return { ...out, unsure: true, heard: text, state: state() }; }
    before = { was, last: out.message.id };
    return { ...out, heard: text, state: state() };
  };

  const routes = {
    'GET /api/state': async () => state(),
    'GET /api/sweater.svg': async (req, res) => send(res, 200, 'image/svg+xml', sweater(store.read().rows)),
    'GET /api/export': async (req, res) => { res.setHeader('content-disposition', 'attachment; filename="auntie-tinsel-memory.json"'); send(res, 200, 'application/json', JSON.stringify(store.read(), null, 2)); },
    'POST /api/say': async req => {
      const text = clean(JSON.parse(await body(req, 1e4)).text, 1000);
      if (!text) throw new Oops(400, 'Say something, dear.');
      return inTurn(async () => { spend(); return converse(text); });
    },
    'POST /api/voice': async req => {
      const type = req.headers['content-type'] || '';
      if (!/^audio\//.test(type)) throw new Oops(415, 'That is not a voice note.');
      const clip = await body(req, 10e6);
      if (clip.length < 200) throw new Oops(400, 'That recording was empty. Try again.');
      return inTurn(async () => {
        spend();
        const heard = await listen(cfg, clip, type, store.read().promises.filter(p => p.status === 'open').map(p => p.text));
        const text = clean(heard.text, 1000);
        if (!text) throw new Oops(422, "I couldn't make that out. Speak up, dear.");
        if (heard.unsure) return { unsure: true, heard: text, doubts: heard.doubts };
        return converse(text, true);
      });
    },
    // Takes back the last turn, for when she misheard. Spending is not refunded.
    'POST /api/undo': async () => inTurn(async () => {
      const b = before; before = null;
      if (!b) throw new Oops(409, 'There is nothing to take back.');
      // Something newer has happened, such as a scheduled voicemail. Do not wipe it.
      const ok = store.update(s => { if (s.messages.at(-1)?.id !== b.last) return false; Object.assign(s, b.was, { usage: s.usage }); return true; });
      if (!ok) throw new Oops(409, 'Too late to take that back, dear. Just tell me what I got wrong.');
      return { state: state() };
    }),
    'POST /api/nag': async () => inTurn(async () => { before = null; if (store.dueForNag().length) spend(); return { message: await nag(cfg, store), state: state() }; }),
    'POST /api/toast': async () => inTurn(async () => {
      const w = store.week();
      if (!w.kept.length && !w.broken.length && !w.postponed.length) throw new Oops(409, 'Nothing to toast yet, dear. Keep, break or postpone a promise first.');
      spend(); before = null;
      return { ...(await toast(cfg, store, ugliness(store.read().rows))), state: state() };
    }),
    'POST /api/read': async () => { store.update(s => s.messages.forEach(m => { delete m.unread; })); return state(); },
    'POST /api/reset': async () => inTurn(async () => { const { usage } = store.read(); store.reset(); store.update(s => { s.usage = usage; }); audio.clear(); before = null; return state(); }),
    'POST /api/skip-day': async () => { if (!cfg.demo) throw new Oops(404, 'Not found'); before = null; store.update(s => { s.dayOffset++; }); return state(); },
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob: data:; media-src 'self' blob: data:; frame-ancestors 'none'");
    try {
      if (req.method === 'GET' && FILES[url.pathname]) { const [f, t] = FILES[url.pathname]; res.setHeader('cache-control', 'no-cache'); return send(res, 200, t, fs.readFileSync(path.join(PUBLIC, f))); }
      if (req.method === 'GET' && url.pathname === '/healthz') return send(res, 200, 'text/plain', 'ok');
      res.setHeader('cache-control', 'no-store');
      // Blocks other websites from posting on the user's behalf.
      if (req.method === 'POST' && req.headers['x-auntie'] !== '1') throw new Oops(403, 'Forbidden');
      if (req.method === 'POST' && url.pathname === '/api/login') {
        fails = fails.filter(t => Date.now() - t < 6e5);
        if (fails.length >= 20) throw new Oops(429, 'Too many guesses. Wait ten minutes.');
        const { passcode } = JSON.parse(await body(req, 1e3));
        if (!same(String(passcode || ''), cfg.passcode)) { fails.push(Date.now()); throw new Oops(401, "That's not it, dear."); }
        const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        res.setHeader('set-cookie', `auntie=${session}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure}`);
        return json(res, 200, { ok: true });
      }
      if (!authed(req)) throw new Oops(401, 'Who is it?');
      const speech = req.method === 'GET' && url.pathname.match(/^\/api\/speech\/([0-9a-f]{8})$/);
      if (speech) {
        const m = store.read().messages.find(m => m.id === speech[1] && m.role === 'auntie');
        if (!m) throw new Oops(404, 'Not found');
        if (!audio.has(m.id)) { const mp3 = await speak(cfg, m.text); if (!mp3) return send(res, 204, 'text/plain', ''); audio.set(m.id, mp3); if (audio.size > 40) audio.delete(audio.keys().next().value); }
        return send(res, 200, 'audio/mpeg', audio.get(m.id));
      }
      const route = routes[`${req.method} ${url.pathname}`];
      if (!route) throw new Oops(404, 'Not found');
      const out = await route(req, res);
      if (!res.writableEnded) json(res, 200, out);
    } catch (e) {
      if (!e.status && !(e instanceof SyntaxError)) console.error(new Date().toISOString(), e.message);
      const status = e.status || (e instanceof SyntaxError ? 400 : 502);
      if (!res.headersSent) json(res, status, { error: e.status ? e.message : status === 400 ? 'Bad request' : 'Auntie dropped a stitch. Check the server log, then try again.' });
    }
  });
}
const send = (res, status, type, data) => { res.writeHead(status, { 'content-type': type }); res.end(data); };
const json = (res, status, data) => send(res, status, 'application/json', JSON.stringify(data));
async function body(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Oops(413, 'Too long, dear. Keep it short.'); parts.push(c); }
  return Buffer.concat(parts);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cfg = loadConfig();
  createServer(cfg).listen(cfg.port, '0.0.0.0', () => console.log(`Auntie Tinsel is up on port ${cfg.port}${cfg.mock ? ' (mock mode)' : ''}`));
}
