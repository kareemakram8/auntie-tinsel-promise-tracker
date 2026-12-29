# Final polish report

December 29, 2026. Branch: `hackmas-round-2`, brought up to date with `main` first. Merged into `main` with approval. The live Sprite changes only when it is updated.

## Problems found and fixed

| Priority | What was wrong | Why it matters | Change | Effort |
| --- | --- | --- | --- | --- |
| P0 | "Skip to tomorrow" moved the real calendar, and rehearsing wrote to the real sweater | A demo could spoil real data | A practice sweater with its own memory and calendar. The server refuses to skip real days. A calendar already left ahead can be put back | Medium |
| P0 | Nobody could see the product without the passcode | A judge met a login box | "Watch a made-up week" on the front door: about 40 seconds without sound, no AI, fixed words, real knitting code. It exposes no private data | Large |
| P0 | Her hearing had only been tested with computer voices | The biggest unknown | A hearing test in the drawer: read six lines, see what she heard, copy the results | Medium |
| P0 | Did it, Didn't and Later waited for the AI before anything moved | The page felt stuck | The sweater changes first, and her remark follows. With a pretend AI that takes 2.5 seconds, the change went from 2,554 ms to 28 ms after the click | Medium |
| P0 | She stayed silent while the AI thought | It felt like a machine loading | A short reaction recorded in advance plays at once (42 ms in the same test), then her real remark. Sad news skips the shortcut and the jokes | Medium |
| P1 | "Do a run" and "go for a run" counted as different promises | AGAIN could miss a repeat, and duplicates could appear | Matching ignores filler words but keeps "call my brother" and "call my mother" apart | Small |
| P1 | She saw past excuses only for the current promise | Weaker callbacks | Every past excuse for the same promise is listed for her, oldest first | Small |
| P1 | The share card downloaded unseen | No moment of delight | A preview with Auntie giving her verdict, then save, or share on phones that allow it | Small |
| P1 | The samples vanished after the first promise | Newcomers lost the explanation too early | They stay until one promise has an outcome | Small |
| P2 | Sweater drawings were sent uncompressed | Slow on phones | Compressed, along with other text | Small |

## Files changed

`server.js`, `lib/store.js`, `lib/auntie.js`, `lib/voice.js`, `lib/story.js` (new), `public/index.html`, `public/app.js`, `public/style.css`, `setup.sh`, `agent-check.js`, `test/auntie.test.js`, `README.md`, `SETUP.md`. No new dependencies.

## What has been tested, and how

**Real services, on the Sprite, with an earlier version**
- Voice, hearing and brain checks in `setup.sh`, repeatedly.
- `voice-check.js`, last run: 38 of 40 right, 2 asked, 0 wrong. Computer voices in four accents, three speeds and two noise levels.
- `agent-check.js`: 17 of 19 passed. The problems found were fixed, but it has not been rerun.
- Promises were still there after her program restarted.

**Simulated services, this version**
- 43 of 43 automated tests.
- 106 of 106 browser checks in Chromium at desktop and phone sizes.

**Not tested**
- This version on the Sprite.
- A real human voice, including Egyptian English. Use "Test her hearing".
- Whether the sounds and voices are pleasant to listen to.
- The real daily schedule, and a restart of the whole Sprite.
- Real phones, Safari, Firefox and screen readers.
- Real people using it without help.

## Known limits

- A mishearing that still makes a sensible promise can be saved. She says it back, and it can be undone.
- One sweater per passcode.
- Voicemails wait on the page.
- Practice is a setting for the whole app, so two people logged in at once would share it.

## Before submitting

1. Update the Sprite, then run the hearing test in your own voice.
2. Confirm the daily check-in arrives.
3. Practise the video on the spare sweater, then record it.
4. Open the live page in a private window and watch the made-up week, as a judge would.
5. Post, then submit the form.
