// Makes one real call to each connector so problems show up before the demo does.
import { loadConfig } from './lib/config.js';
import { listen, speak } from './lib/voice.js';
import { call } from './lib/gateway.js';
const cfg = loadConfig();
try {
  const mp3 = await speak(cfg, 'Hello dear, it is your Auntie Tinsel.');
  console.log(`  voice: ok (${mp3.length} bytes)`);
  console.log(`  hearing: ok ("${await listen(cfg, mp3, 'audio/mpeg')}")`);
  const r = await call('openrouter', cfg.openrouterBase, ['/api/v1', '/v1', ''], '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: cfg.model, max_tokens: 200, reasoning: { enabled: false }, messages: [{ role: 'user', content: 'Reply with the word ready.' }] }) }, /json/);
  const j = await r.json();
  if (!j.choices) throw new Error(JSON.stringify(j).slice(0, 300));
  console.log(`  brain: ok (${cfg.model})`);
} catch (e) { console.error(`  FAILED: ${e.message}`); process.exit(1); }
