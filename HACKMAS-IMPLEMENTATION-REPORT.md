# Hack-mas implementation report

Date: December 29, 2026. Branch: `hackmas-polish`. **Not deployed.** The live Sprite still runs `main`.

## Hack-mas requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Runs on a Sprite | Verified for `main` | Setup output from the Sprite; the public page answers |
| Uses a Sprites connector | Verified for `main` | Setup found the Deepgram and OpenRouter connectors connected, and real calls to both worked |
| Keys stay off the Sprite | Verified in code and setup output | No key in the repo, its history or the service settings; a test checks that no `Authorization` header is sent |
| Personal agent that takes actions | Verified | The real model recorded a promise during setup |
| Memory persists | Partly verified | Survives a killed and restarted server in tests; a real Sprite restart is untested |
| Proactive follow-up | Partly verified | Check-in logic is tested; the daily schedule on the Sprite is unconfirmed |

## Changes

1. **Pending rows.** A promise casts on an unfinished row at once. That same row becomes lovely, ugly or loose-threaded. One row per promise.
2. **Safer listening.** Low-confidence audio, or words that make an odd promise, are held for correction and save nothing. The page names the doubtful words and shows a live microphone level.
3. **Row stories.** Tap a row, or use the keyboard, to see the promise, dates, status, excuses and Auntie's comment.
4. **Knitting animation.** Rows appear stitch by stitch. Kept rows sparkle, broken rows are knitted furiously and shake, postponed rows drop threads. Off with reduced motion.
5. **Personality.** She sees her recent lines and is told not to repeat them, and to mention only recorded memories.
6. **Christmas toast.** Covers the last seven days. Code counts the numbers. A speech containing a number that isn't in the records is rejected and replaced by a plain one.
7. **Page.** Starter suggestions, clear confirmations, "Did it / Didn't / Later" buttons, status messages, better errors, and the sweater moved up on phones.

## Bugs fixed

- A new promise did not change the sweater.
- Postponing and then resolving a promise made two rows.
- Two check-ins at the same moment could leave two voicemails, and a failed one was not retried that day.
- She could claim to have recorded something that was refused.
- Undo could wipe a newer voicemail.
- The web server and the scheduled job could overwrite each other's changes.
- There was no way to correct or remove a misheard promise later.

## Files

Changed: `lib/auntie.js`, `lib/gateway.js`, `lib/store.js`, `lib/sweater.js`, `lib/voice.js`, `server.js`, `public/app.js`, `public/index.html`, `public/style.css`, `test/auntie.test.js`, `README.md`, `SETUP.md`, `docs/preview.png`.
Added: `voice-check.js`, this report. No new dependencies.

## Tests executed

| Suite | Result |
| --- | --- |
| Automated (`npm test`) | 18 of 18 passed |
| Browser, Chromium, desktop and phone size | 31 of 31 checks passed |
| Data written by `main`, opened by this branch | Upgraded with no rows, promises or messages lost |

These ran with stand-in Deepgram and OpenRouter replies. The browser console showed only the expected 401 before login and failures the tests caused on purpose. The server logged no errors.

### Not executed

- This branch on the real Sprite, with the real model and voices
- `voice-check.js` against real Deepgram (accents, speed, noise), or a real person's voice
- Her humour and memory use over a long real conversation
- Hearing the audio play, a real phone, Safari or Firefox
- A denied microphone permission (a missing microphone was tested)
- A real Sprite restart and the real daily schedule

## Remaining issues

- A confident mishearing that still makes a sensible promise can get through. "That's not what I said" takes it back.
- The toast check catches wrong numbers, not every possible wrong word.
- The sweater shows the latest 26 rows. Older rows open with "Row above".
- Twenty wrong passcodes in ten minutes block new logins for everyone. Log in before a live demo.
- Rows that the old version made for a postponed promise stay as separate rows.

## Deploy (only after approval)

After the branch is merged into `main`, from your computer:

```
fly sprites exec -s auntie-tinsel -- git -C /home/sprite/auntie-tinsel-promise-tracker pull
fly sprites exec -s auntie-tinsel -- bash -l /home/sprite/auntie-tinsel-promise-tracker/setup.sh --auto
```

The first change to her memory saves a copy as `~/.auntie-tinsel/memory.v1-backup.json`. "Start over" deletes that copy too.

To go back, inside the Sprite: `git checkout 29e6d20`, copy the backup over `memory.json`, then `sprite-env services restart auntie`. Promises made since the upgrade would be lost.

## Suggested demo (60 seconds)

1. "I'll go for a run and call my brother tomorrow." Two unfinished rows appear.
2. Skip to tomorrow and play the voicemail.
3. "I called my brother." The lovely row knits itself.
4. "I didn't run, it was too windy." Neon, googly eyes, shake.
5. Tap the ugly row to show the excuse she kept.
6. Finish on the Christmas toast and the sweater.
