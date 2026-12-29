# Final report, 29 December 2026

Branch `hackmas-round-2`. Not merged, not deployed.

## Summary

The promise lifecycle was attacked on purpose, and nine bugs were fixed, two of them able to change or delete the wrong promise. There are six different sweater designs, a finishing ceremony, and an updated landing page. Everything passes with a simulated AI and voice. The first real-AI run passed 29 of 33; its weak spots were fixed and rerun three times each, and 25 of 27 passed. The last two are explained below. A real voice and a real phone are still untested on this version.

## What was added

- Six designs: The Reindeer Disaster, Neon Nightmare, The Gingerbread Incident, The Christmas Explosion, Grandma's Attic, Absolute Nonsense. Each has its own wool, sleeves, trim, collar, hem, palettes and chest piece. The design depends only on the sweater's number, so it never changes and never touches promise data.
- Dressed-up pictures: telephones with googly eyes, running shoes with antlers, a dumbbell in a Santa hat, a pencil with a face.
- A ceremony when all five promises are kept or broken: a title, a final score, gold piping, a rosette, confetti and the share card. A postponed promise is still open, so it does not count.
- Landing page: the headline "Make a promise. I'll remember.", Auntie's greeting in her own speech bubble, and a rail of all six designs.
- `agent-check.js` grew from 24 to 33 real-AI scenarios and prints a log of input, expected, actual and result.

## Bugs fixed

See [AUDIT.md](AUDIT.md).

## Files changed

`lib/designs.js` (new), `lib/sweater.js`, `lib/store.js`, `lib/auntie.js`, `lib/gateway.js`, `server.js`, `public/index.html`, `public/app.js`, `public/style.css`, `agent-check.js`, `test/auntie.test.js`, `docs/`.

## Test results

| Kind | Result |
|---|---|
| Automated tests, simulated services | 76 of 76 passed |
| Browser: demo walk on desktop, phone size and reduced motion | 52 of 52 passed |
| Browser: landing page, visitors, login, six widths from 320 to 1920 px | 56 of 56 passed |
| Browser: five rows, sixth promise, history | 29 of 29 passed |
| Browser: made-up week, practice, hearing test, share card | 21 of 21 passed |
| Browser: whole app, offline, keyboard, microphone refused, export, erase | 91 of 91 passed |
| 300 random lives of up to 25 steps | No promise lost, swapped or doubled |
| 24 bursts of quick taps on a slow connection | No wrong sweater shown |
| AI service down, AI hanging, voice service down (simulated) | Clear message, nothing changed or lost |
| Check-in program, run by hand with a simulated AI | Left one voicemail, did not repeat it |
| Secret scan over the full Git history | Nothing found |

The browser is Chromium. Phone tests use a phone-sized window, not a phone.

## First real-AI run, 29 December, 20:19 Cairo

`anthropic/claude-haiku-5.5` through OpenRouter, version `22d8cde`: 29 of 33 passed. No promise overwrote another, the right one of five was closed, and sad news was met kindly.

| Finding | Cause | Fix |
|---|---|---|
| Three good toasts were thrown away | The number check read "sixty-seven" as a false seven | Numbers in words are understood |
| "Actually, I'll read the book today" did not move the date | The duplicate check ignored the new day | A named day moves the promise |
| A broken promise was called "a loose thread" | The model mixed up two outcomes | A sentence that disagrees with the sweater is left out |
| An old excuse was not mentioned | The model overlooked it in the history | The excuse is handed to her with the message |
| "I have cast on your first row", about snow | A prompt line meant for first promises only | The line now applies only when a promise is made |
| "Shall I mark it as kept?", when it already was | Model habit | Left out, as above |
| A lost "didn't" was asked back unchanged | No better guess was built | The guess now restores the "didn't" |

### Second real-AI run, weak spots only, three times each

Version `96fb36c`: 25 of 27 passed. One failure was a test that was too strict. In the other, the model ignored "I'll read the book today" once in three tries; the code now moves a promise itself when the words are plain. She also said "third time" when it was the second, which is now checked against the records. These last three changes are covered by automated tests, not by another real-AI run.

## Blocked or not verified

| Test | Why | How to unblock it |
|---|---|---|
| Real speech in several accents and with noise | Same | Run `voice-check.js` on the Sprite |
| Egyptian English | Needs a real speaker | Settings and extras, "Test her hearing" |
| A real phone, Safari, Firefox | None available | Open the page on them |
| Screen reader | None available | Try VoiceOver or TalkBack |
| Daily check-in on its real schedule | Would change the live Sprite | Create the automation, then wait for its time |
| Full Sprite restart | Would interrupt the live app | Restart it, then check that your sweater is still there |

Earlier versions scored 38 of 40 on the voice check and 17 of 19 on the AI check. Those results do not prove anything about this version.

## Known limits

- Visitors spend the owner's Deepgram and OpenRouter credit: 40 turns a day each, 400 a day together.
- A visitor's sweater belongs to one browser. Clearing cookies loses it.
- Scheduled voicemails are for the owner's sweater only.
- She understands English only.
- The seventh sweater reuses the first design with its sleeves swapped.

## Run it

Locally, with a simulated AI and voice:

```
npm test
npm run mock      # then open http://localhost:8080
```

For the real thing, see [SETUP.md](../SETUP.md).
