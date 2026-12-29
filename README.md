# Auntie Tinsel

**A nosy Christmas auntie who remembers every promise you make and knits the results into a sweater.**

![Auntie Tinsel looking stern beside a half-lovely, half-hideous Christmas sweater](docs/preview.png)

Tell her what you're going to do, out loud. She writes it down, checks up on you when it's due, and quotes your old excuses back at you. Every promise casts on an unfinished row straight away. Keep it and she knits a lovely row. Break it and you get neon stripes, googly eyes and a crooked reindeer with a blinking nose. Postpone one and she leaves a loose thread.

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
- **Checks the model's work.** The model can only propose changes. `lib/store.js` validates each one, and if none is accepted she says so instead of pretending.
- **Asks when she mishears.** Unclear audio or odd sentences are held for you to correct, and nothing is saved until you do.
- **Checks out loud.** "Did you mean you'll call your brother?" You can just answer yes or no.
- **Knits what it was about.** A run becomes running shoes, a call becomes a phone. Break it and they turn up crooked in the neon.
- **Six sweaters, all regrettable.** Five promises fill one. She names it, sews on a rosette, and starts a different design. You can look back at them all.
- **Shows how she feels.** Seven moods, plus a hand to her ear while you talk and a finger in the air while she does.
- **Lets you pick her voice.** Four Deepgram voices, with samples.
- **Never lets a repeat slide.** Break the same promise twice, or reuse an excuse, and she knits AGAIN into the row. Three kept in a row earn gold stars.
- **Notices patterns.** Streaks, repeated excuses and repeat offences are worked out from her records, not guessed.
- **Tells the story of every row.** Tap one to see the promise, dates, excuses and what she said.
- **Gives a Christmas toast.** She sums up your last seven days. The numbers are counted by code, not by the model.
- **A private sweater for every visitor.** No account and no passcode: the browser keeps a random ticket that opens one memory folder. The owner's own sweater stays behind a passcode, and daily limits cap what each visitor, and all visitors together, can spend.

## Try it without any accounts

Needs Node 20 or newer.

```
npm run mock     # then open http://localhost:8080, passcode: cocoa
npm test
```

Mock mode uses canned replies and captions, with no voice.

## Run it for real

See [SETUP.md](SETUP.md).

## Try it

Open the page and press **Meet Auntie**. You get your own empty sweater straight away. **Watch her in action** plays a made-up week with fixed words, which is the quickest way to see everything she knits.

![The six designs](docs/six-designs.png)

## Built with AI help

Designed and written with Claude, as the Hack-mas rules allow. MIT licensed.
