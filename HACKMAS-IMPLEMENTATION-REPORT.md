# Hack-mas implementation report

Updated December 29, 2026. Round 1 is merged into `main`. Round 2 is on the branch `hackmas-round-2` and is **not deployed**.

## Initial audit

The design is sound: a small Node server with no dependencies, a JSON memory on the Sprite's disk, a model that can only propose changes, and code that checks them. The weak points were reliability around updates and dates, how she handles unclear speech, and a sweater that did not show what promises were about.

## Confirmed bugs, all fixed

Round 2 (the first four were reproduced before fixing):

1. An old server could serve a newer page, causing `s.rows.find is not a function`. Files are now loaded at startup, setup waits for the exact new version, and open pages reload themselves.
2. "Later" failed on a promise due tomorrow.
3. Moving a promise earlier counted as a postponement.
4. Playing one of several voicemails marked all of them as heard.
5. A late voice reply could start playing while you were talking.
6. If a check-in failed after "Skip to tomorrow", the page did not show the new day.
7. A failure in the microphone meter could have stopped recording.

Round 1: no visible row for a new promise, double rows after postponing, double voicemails, claims about refused actions, undo wiping a voicemail, processes overwriting each other, and no way to correct an old mishearing.

## Improvements

- **Voice:** she asks "Did you say...?" out loud, offers her best guess, and accepts a spoken yes or no. Small words no longer trigger a question. Talking interrupts her.
- **Memory and personality:** streaks, repeated excuses, repeat promises and past check-ins are worked out by code and given to her. She gets more dramatic each time she has to ask again.
- **Sweater:** the share button now makes a 1080x1350 card with the score and a verdict. It shows counts only, never promise text.
- **Check-ins:** voicemails play one at a time, oldest first, and the browser tab shows a count.

## New features, and what was left out

| Idea | Value | Effort | Risk | Decision |
| --- | --- | --- | --- | --- |
| Promise-specific designs | High | Medium | Low | **Built**, 11 pictures |
| Pick her voice | High for Deepgram | Small | Low | **Built**, 4 voices |
| Bribes | Medium | Medium | Medium | Left out: weakens "she never forgets" |
| Phone notifications | Medium | Large | High | Left out: permissions and delivery vary by phone |
| Family mode | Medium | Large | High | Left out: changes logins and stored data |

## Hack-mas requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Runs on a Sprite | Verified for an earlier `main` | Setup output from the Sprite |
| Genuine Sprites connector | Verified for an earlier `main` | Real Deepgram and OpenRouter calls through the gateway |
| Credentials stay in the gateway | Verified in code | No key in the repo or service settings; a test checks no `Authorization` header is sent |
| Takes real actions | Verified for an earlier `main` | The real model recorded a promise |
| Memory persists | Partly | Survives a killed server in tests; a Sprite restart is untested |
| Scheduled behaviour | Partly | Logic tested; the real schedule is unconfirmed |

## Tests executed

| Suite | Result |
| --- | --- |
| Automated (`npm test`) | 36 of 36 passed |
| Browser, Chromium, desktop and phone size | 81 of 81 passed |
| Setup with stand-in tools and an old server still running | Passed, waited for the new version |
| Interruption test with the fix removed | Failed, as it should |

All of these used stand-in AI and speech replies.

### Not executed

- Round 2 on the real Sprite, with the real model and voices
- A real person's voice, audible playback, a real phone, Safari or Firefox
- A real Sprite restart and the real daily schedule

## Files

Added in round 2: `lib/motifs.js`, `agent-check.js`, `docs/share-card.png`. Changed: `lib/auntie.js`, `lib/store.js`, `lib/sweater.js`, `lib/voice.js`, `public/*`, `server.js`, `setup.sh`, `test/auntie.test.js`, `README.md`, `SETUP.md`, `docs/preview.png`. No new dependencies.

## Remaining issues, now closed

| Issue | Fix |
| --- | --- |
| A confident mishearing could slip in | A promise made by voice is always said back with its day. If her reply leaves it out, code adds it |
| The toast check caught only wrong numbers | It also rejects swapped counts and quotations that are not in the records |
| Rows past the latest 26 were hard to find | A button opens the older rows |
| Strangers could lock you out with wrong guesses | Limits are per visitor, and a browser that has logged in before is not affected by others |
| Login page logged a 401 error | The page now asks quietly whether it is locked |
| Denied microphone was untested | Tested: she explains how to allow it, and typing still works |

## First real voice test

`voice-check.js` ran on the Sprite against real Deepgram with synthetic voices. The results reviewed include 7 problem cases: 5 mishearings the speech check did not notice and 2 it did. Most were fast or noisy. The worst pattern was a lost "didn't", such as "I can go for a run. It was too windy."

Fixes made since:

- A second Deepgram model listens at the same time. The brain sees both versions and asks when their meanings differ.
- An excuse with its "didn't" missing always triggers a question.
- When audio is doubtful, code blocks any change until you confirm.
- The test now checks what she would write down, not only the words.

Second run on the Sprite, after those fixes: of 40, **19 right, 21 she asked first, 0 wrong**. Safe, but she asked too often. Since then, agreement between the two listeners, or a clear mention of a promise she already has, settles the doubt. 

Third run on the Sprite: **23 right, 12 asked, 5 nothing written down, 0 wrong**. "I will call my brother tomorrow" was right in 19 of 20 cases, including heavy noise in three of four accents. Most remaining questions were not about hearing: she heard "I didn't go for a run. It was too windy." correctly, then asked whether it happened. That sentence is now treated as a confession, by instruction and by code. 

Fourth run on the Sprite, after that fix: **38 right, 2 asked, 0 nothing, 0 wrong**, and no needless questions. All 24 clean, fast and slow cases were right.

| Run | Right | Asked | Nothing | Wrong |
| --- | --- | --- | --- | --- |
| 2 | 19 | 21 | 0 | 0 |
| 3 | 23 | 12 | 5 | 0 |
| 4 | 38 | 2 | 0 | 0 |

Limits of this test: it uses synthetic voices and two sentences, and both sentences contain phrases Deepgram is told to listen for. Expect lower accuracy with real people and unusual promises.

## First real AI test

`agent-check.js` on the Sprite: **17 of 19 passed**. The two failures were a swimming promise given a graduation cap, because of an unclear picture name, and a lost "didn't" that the test sent without the guard the microphone path uses. Reading the passing lines also showed a guess that named an invented person, "again" and "all week" with no history, a broken row called a loose thread, needless "shall I record it?", and "Oh, darling" at the start of most lines. All are addressed by instruction, and repeated openings also by code. The test now has 21 checks covering these. Not yet rerun on the Sprite.

## Voice delay

Reported on the live app: her words appeared, then she spoke after a pause. Replies are now recorded in pieces, starting as soon as she knows what to say, and her words appear with her voice. In a browser test with a simulated slow voice service, the gap fell from 2.6 seconds to none, and her voice started after 0.5 seconds instead of 2.6. Real timings depend on Deepgram and are not yet measured.

**The latest status is in `docs/FINAL-REPORT.md`.** The sections below record earlier rounds.

## Design

The interface was reviewed and reworked on the `design-polish`, `older-promises` and `character-polish` branches. See `docs/UX-REPORT.md` for the audit, changes, screenshots and tests.

## Still open

- Real voices, accents and the real AI need the checks below, run on the Sprite.
- The real daily schedule and a real Sprite restart need checking after deployment.
- The toast check compares numbers and quotations. It cannot judge every other word.
- The per-visitor login limit relies on Fly's visitor address header. If it is missing, everyone shares the 20 tries, but known browsers still get their own.

## Check with the real services, without touching the live app

```
fly sprites exec -s auntie-tinsel -- git clone -b hackmas-round-2 https://github.com/kareemakram8/auntie-tinsel-promise-tracker.git /home/sprite/auntie-test
fly sprites exec -s auntie-tinsel -- /usr/local/share/mise/shims/node /home/sprite/auntie-test/agent-check.js
fly sprites exec -s auntie-tinsel -- /usr/local/share/mise/shims/node /home/sprite/auntie-test/voice-check.js
```

## Deploy (only after approval and merging)

```
fly sprites exec -s auntie-tinsel -- git -C /home/sprite/auntie-tinsel-promise-tracker pull
fly sprites exec -s auntie-tinsel -- bash -l /home/sprite/auntie-tinsel-promise-tracker/setup.sh --auto
```

To undo round 2, inside the Sprite: `git checkout 21383a1`, then `sprite-env services restart auntie`. Memory stays as it is.

## Recommended demo (60 seconds)

1. "Auntie, I'll go for a run and call my brother tomorrow." Two unfinished rows appear.
2. Skip to tomorrow. Play her voicemail.
3. "I called my brother." A row of little phones knits itself and sparkles.
4. "I didn't run, it was too windy." Upside-down shoes, neon, googly eyes, shake.
5. Promise the run again, and let her quote the wind.
6. End on the Christmas toast, then the share card.
