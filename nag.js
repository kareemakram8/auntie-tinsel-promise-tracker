// Run by a Sprites automation: node nag.js
import { loadConfig } from './lib/config.js';
import { Store } from './lib/store.js';
import { nag } from './lib/auntie.js';
const cfg = loadConfig(), store = new Store(cfg.dataDir, cfg.timezone);
if (store.dueForNag().length && !cfg.mock && !store.spend(cfg.dailyLimit)) { console.log('Daily limit reached.'); process.exit(0); }
const m = await nag(cfg, store);
console.log(m ? `Voicemail left: ${m.text}` : 'Nothing due. Auntie is having a sherry.');
