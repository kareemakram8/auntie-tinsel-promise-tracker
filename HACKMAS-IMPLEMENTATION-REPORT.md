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
| Automated (`npm test`) | 26 of 26 passed |
| Browser, Chromium, desktop and phone size | 38 of 38 passed |
| Setup with stand-in tools and an old server still running | Passed, waited for the new version |
| Interruption test with the fix removed | Failed, as it should |

All of these used stand-in AI and speech replies.

### Not executed

- Round 2 on the real Sprite, with the real model and voices
- `agent-check.js` and `voice-check.js` against the real services. Accents, speed and noise are therefore **untested**
- A real person's voice, audible playback, a real phone, Safari or Firefox
- A denied microphone permission (a missing microphone was tested)
- A real Sprite restart and the real daily schedule

## Files

Added in round 2: `lib/motifs.js`, `agent-check.js`, `docs/share-card.png`. Changed: `lib/auntie.js`, `lib/store.js`, `lib/sweater.js`, `lib/voice.js`, `public/*`, `server.js`, `setup.sh`, `test/auntie.test.js`, `README.md`, `SETUP.md`, `docs/preview.png`. No new dependencies.

## Remaining issues

- A confident mishearing that still makes a sensible promise can get through. "That's not what I said" takes it back.
- The toast check catches wrong numbers, not every wrong word.
- The sweater shows the latest 26 rows.
- Twenty wrong passcodes in ten minutes block new logins for everyone. Log in before a live demo.

## Deploy (only after approval and merging)

```
fly sprites exec -s auntie-tinsel -- git -C /home/sprite/auntie-tinsel-promise-tracker pull
fly sprites exec -s auntie-tinsel -- bash -l /home/sprite/auntie-tinsel-promise-tracker/setup.sh --auto
```

Then check the real services:

```
fly sprites exec -s auntie-tinsel -- /usr/local/share/mise/shims/node /home/sprite/auntie-tinsel-promise-tracker/agent-check.js
fly sprites exec -s auntie-tinsel -- /usr/local/share/mise/shims/node /home/sprite/auntie-tinsel-promise-tracker/voice-check.js
```

To undo round 2, inside the Sprite: `git checkout 21383a1`, then `sprite-env services restart auntie`. Memory stays as it is.

## Recommended demo (60 seconds)

1. "Auntie, I'll go for a run and call my brother tomorrow." Two unfinished rows appear.
2. Skip to tomorrow. Play her voicemail.
3. "I called my brother." A row of little phones knits itself and sparkles.
4. "I didn't run, it was too windy." Upside-down shoes, neon, googly eyes, shake.
5. Promise the run again, and let her quote the wind.
6. End on the Christmas toast, then the share card.
