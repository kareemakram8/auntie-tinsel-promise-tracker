// Makes one real call to each connector so problems show up before the demo does.
import { loadConfig } from './lib/config.js';
import { listen, speak } from './lib/voice.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { think } from './lib/auntie.js';
import { Store } from './lib/store.js';
const cfg = loadConfig();
try {
  const mp3 = await speak(cfg, 'Hello dear, it is your Auntie Tinsel.');
  console.log(`  voice: ok (${mp3.length} bytes)`);
  console.log(`  hearing: ok ("${(await listen(cfg, mp3, 'audio/mpeg')).text}")`);
  // A full turn against an empty, throwaway memory: she must record a promise.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-check-'));
  const out = await think(cfg, new Store(dir, cfg.timezone), "I'll go for a run tomorrow.");
  fs.rmSync(dir, { recursive: true });
  if (!out.actions.some(a => a.type === 'add_promise')) throw new Error('her brain answered but recorded no promise');
  console.log(`  Auntie says: "${out.reply}"`);
  console.log(`  brain: ok (${cfg.model})`);
} catch (e) { console.error(`  FAILED: ${e.message}`); process.exit(1); }
