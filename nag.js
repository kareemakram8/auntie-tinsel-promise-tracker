// Run by a Sprites automation: node nag.js
import { loadConfig } from './lib/config.js';
import { Store } from './lib/store.js';
import { nag } from './lib/auntie.js';
import { checkOnGuests } from './lib/extras.js';
import { remind, vapid } from './lib/push.js';
const cfg = loadConfig(), store = new Store(cfg.dataDir, cfg.timezone);
if (store.dueForNag().length && !cfg.mock && !store.spend(cfg.dailyLimit)) console.log('Daily limit reached.');
else try {
  const m = await nag(cfg, store);
  if (m) await remind(cfg.dataDir, vapid(cfg.dataDir));
  console.log(m ? 'Voicemail left for the owner.' : 'Nothing due. Auntie is having a sherry.');
} catch (e) { console.error(`The owner's check-in failed: ${e.message}`); process.exitCode = 1; }
// Visitors who switched reminders on. Ready-made lines, so no AI is used.
if (cfg.guests) { const g = await checkOnGuests(cfg, vapid(cfg.dataDir)); console.log(`Visitors: ${g.asked} asked, ${g.sent} reminders sent.`); }
