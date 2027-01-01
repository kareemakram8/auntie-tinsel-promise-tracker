import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

// A backup copy away from Fly.io has no connectors. There the host's own secret
// settings hold the keys, and they are read from the environment at the moment of the call.
const DIRECT = { openrouter: ['https://openrouter.ai', 'OPENROUTER_API_KEY', 'Bearer'], deepgram: ['https://api.deepgram.com', 'DEEPGRAM_API_KEY', 'Token'] };
const keyFor = name => (process.env[DIRECT[name]?.[1]] || '').trim();
export const hosted = () => Object.keys(DIRECT).some(keyFor);

// On a Sprite, every outside call goes through a Sprites connector. No API key appears in
// this codebase or on this machine: the gateway identifies the Sprite and adds
// the credential on its way out.
const found = new Map();

export async function findConnector(name, override) {
  if (override) return override.replace(/\/$/, '');
  if (keyFor(name)) return DIRECT[name][0];
  if (found.has(name)) return found.get(name);
  let info;
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', name], { timeout: 15000 });
    info = JSON.parse(stdout);
  } catch (e) {
    throw new Error(`Could not look up the ${name} connector. Is this running on a Sprite? (${e.code || e.message})`);
  }
  const base = info.connector?.gateway_base_url;
  if (info.match !== 'connected' || !base) throw new Error(`The ${name} connector is "${info.match}". Add it in the Fly.io dashboard and allow this Sprite to use it.`);
  found.set(name, base.replace(/\/$/, ''));
  return found.get(name);
}

// A connector's base may or may not already include the API's version prefix,
// so try each and remember the one that answers.
const prefixes = new Map();
export async function call(name, override, options, path, init, accept, patience = 30000) {
  const base = await findConnector(name, override);
  const list = prefixes.has(name) ? [prefixes.get(name)] : options;
  const auth = !override && keyFor(name) ? { authorization: `${DIRECT[name][2]} ${keyFor(name)}` } : {};
  let last = '';
  for (const p of list) {
    const res = await fetch(base + p + path, { ...init, headers: { ...init?.headers, ...auth }, signal: AbortSignal.timeout(patience) });
    const type = res.headers.get('content-type') || '';
    if (res.ok && accept.test(type)) { prefixes.set(name, p); return res; }
    last = `${res.status} ${(await res.text()).slice(0, 200)}`;
    if (!res.ok && ![404, 405].includes(res.status)) break;
  }
  throw new Error(`${name} call failed: ${last}`);
}
export const _reset = () => { found.clear(); prefixes.clear(); };
