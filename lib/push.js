// Web push with nothing but Node: VAPID (RFC 8292) and aes128gcm (RFC 8291, 8188).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const b64 = b => Buffer.from(b).toString('base64url'), un64 = s => Buffer.from(String(s), 'base64url');

// Only the browsers' own push services. A visitor chooses this address, so anything else is refused.
const HOSTS = /^(fcm\.googleapis\.com|[\w-]+\.push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com|([\w-]+\.)?push\.apple\.com)$/;
export function validSub(s) {
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname) || s.endpoint.length > 1000) return null;
    if (un64(s.keys.p256dh).length !== 65 || un64(s.keys.auth).length !== 16) return null;
    return { endpoint: u.href, keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } };
  } catch { return null; }
}

// One key pair for this Auntie, made the first time it is needed and kept on her disk.
export function vapid(dir) {
  const file = path.join(dir, 'vapid.json');
  if (!fs.existsSync(file)) {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), jwk = privateKey.export({ format: 'jwk' });
    try { fs.writeFileSync(file, JSON.stringify(jwk), { mode: 0o600, flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  const jwk = JSON.parse(fs.readFileSync(file, 'utf8'));
  return { jwk, publicKey: b64(Buffer.concat([Buffer.from([4]), un64(jwk.x), un64(jwk.y)])) };
}

export function encrypt(text, keys, { salt = crypto.randomBytes(16), secret } = {}) {
  const ecdh = crypto.createECDH('prime256v1'); secret ? ecdh.setPrivateKey(secret) : ecdh.generateKeys();
  const mine = ecdh.getPublicKey(), theirs = un64(keys.p256dh), shared = ecdh.computeSecret(theirs);
  const hkdf = (ikm, s, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const ikm = hkdf(shared, un64(keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine]), 32);
  const key = hkdf(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12);
  const c = crypto.createCipheriv('aes-128-gcm', key, nonce), size = Buffer.alloc(4); size.writeUInt32BE(4096);
  const sealed = Buffer.concat([c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, sealed]);
}

export function authorization(endpoint, id, now = Date.now()) {
  const part = o => b64(JSON.stringify(o)), head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://github.com/kareemakram8/auntie-tinsel-promise-tracker' })}`;
  const sig = crypto.sign('sha256', Buffer.from(head), { key: crypto.createPrivateKey({ key: id.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${b64(sig)}, k=${id.publicKey}`;
}

// 'ok', 'gone' (the browser withdrew it) or 'failed'.
export async function push(sub, text, id, send = fetch) {
  try {
    const res = await send(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { authorization: authorization(sub.endpoint, id), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'normal' }, body: encrypt(text, sub.keys) });
    return res.ok ? 'ok' : res.status === 404 || res.status === 410 ? 'gone' : 'failed';
  } catch { return 'failed'; }
}

// The browsers that asked to be reminded about one sweater.
const listFile = dir => path.join(dir, 'reminders.json');
export const reminders = dir => { try { return JSON.parse(fs.readFileSync(listFile(dir), 'utf8')); } catch { return []; } };
export function setReminders(dir, list) { const f = listFile(dir); if (!list.length) return fs.rmSync(f, { force: true }); const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(list.slice(-8)), { mode: 0o600 }); fs.renameSync(tmp, f); }
// What a lock screen shows never contains the promise itself.
export async function remind(dir, id, send) {
  let n = 0; const gone = [];
  for (const sub of reminders(dir)) { const r = await push(sub, JSON.stringify({ title: 'Auntie Tinsel', body: 'You have a voicemail, dear. She wants to know about a promise.' }), id, send); if (r === 'ok') n++; if (r === 'gone') gone.push(sub.endpoint); }
  if (gone.length) setReminders(dir, reminders(dir).filter(s => !gone.includes(s.endpoint)));
  return n;
}
