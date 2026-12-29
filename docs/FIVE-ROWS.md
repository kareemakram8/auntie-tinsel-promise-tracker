# Five-row sweater and the overwritten promise

**Root cause.** The model proposes actions, and `Store.apply` carried them out. When it filed a new promise as `correct` or `reschedule` on the last open promise, the store trusted it and edited that promise. Row ids were never the problem.

**Fix.** `Store.apply` now receives the user's own words. An existing promise is edited or moved only when those words point at it. Otherwise the action becomes a new promise.

**Capacity.** Each row stores its promise id, a `sweater` number and a `slot` from 0 to 4. A new promise takes the first empty slot on the newest sweater. When all five are used, the next promise starts a new sweater. Finished sweaters stay, and the page can go back to them. The ugliness score belongs to each sweater.

**Old memories.** Version 3 gives existing rows places in the order they were made. The old file is first copied to `memory.v1-backup.json` or `memory.v2-backup.json`.

**Tests.** `node --test` includes tests "row 1" to "row 10" for all of this.
