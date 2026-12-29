import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Settings live in DATA_DIR/config.json (written by setup.sh, never in the repo).
// No API keys belong here: the connectors hold those.
export function loadConfig(env = process.env) {
  const dataDir = path.resolve(env.DATA_DIR || path.join(os.homedir(), '.auntie-tinsel'));
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = path.join(dataDir, 'config.json');
  let saved = {};
  if (fs.existsSync(file)) saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!saved.secret) {
    saved.secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(file, JSON.stringify(saved, null, 2), { mode: 0o600 });
  }
  return {
    dataDir,
    secret: saved.secret,
    port: Number(env.PORT || saved.port || 8080),
    passcode: env.PASSCODE || saved.passcode || '',
    timezone: env.TIMEZONE || saved.timezone || 'UTC',
    model: env.MODEL || saved.model || 'anthropic/claude-haiku-5.5',
    voice: env.VOICE || saved.voice || 'aura-2-athena-en',
    demo: (env.DEMO ?? saved.demo ?? '') == '1',
    mock: env.MOCK === '1',
    dailyLimit: Number(env.DAILY_LIMIT || saved.dailyLimit || 200),
    // Visitors get a sweater of their own without a passcode. These cap what they can spend in a day.
    guests: (env.GUESTS ?? saved.guests ?? '1') != '0',
    guestDaily: Number(env.GUEST_DAILY || saved.guestDaily || 40),
    guestTotal: Number(env.GUEST_TOTAL || saved.guestTotal || 400),
    deepgramBase: env.DEEPGRAM_BASE || '',
    openrouterBase: env.OPENROUTER_BASE || '',
  };
}
