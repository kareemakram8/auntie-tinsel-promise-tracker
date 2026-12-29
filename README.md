# Auntie Tinsel

**A nosy Christmas auntie who remembers every promise you make and knits the results into a sweater.**

![Auntie Tinsel looking stern beside a half-lovely, half-hideous Christmas sweater](docs/preview.png)

Tell her what you're going to do, out loud. She writes it down, checks up on you when it's due, and quotes your old excuses back at you. Keep a promise and she knits a lovely row. Break one and you get neon stripes, googly eyes and a crooked reindeer with a blinking nose. Postpone one and she leaves a loose thread.

Built for Fly.io Hack-mas 2026.

## How it works

```
your voice -> web page -> Sprite (Node server, no dependencies)
                            |- Deepgram connector:   speech to text, and her voice
                            |- OpenRouter connector: her brain
                            |- durable disk:         promises, excuses, sweater
          Sprites automation -> nag.js -> voicemail when something is due
```

- **Runs on a Sprite.** Her memory is one JSON file on the Sprite's durable disk.
- **Uses two Sprites connectors.** The code contains no API keys and sends no `Authorization` header. The gateway adds the credentials.
- **Acts on her own.** A scheduled run finds promises that are due and leaves you a voicemail.
- **Checks the model's work.** The model can only propose adding, resolving, postponing or remembering. `lib/store.js` validates every change.
- **Private by default.** The page needs a passcode, and a daily limit caps spending.

## Try it without any accounts

Needs Node 20 or newer.

```
npm run mock     # then open http://localhost:8080, passcode: cocoa
npm test
```

Mock mode uses canned replies and captions, with no voice.

## Run it for real

See [SETUP.md](SETUP.md).

## Demo mode

"Skip to tomorrow" moves Auntie's calendar forward a day, so a week of promises fits in a one-minute video. It only appears if you turn it on during setup.

## Built with AI help

Designed and written with Claude, as the Hack-mas rules allow. MIT licensed.
