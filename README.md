# Auntie Tinsel 🎄

**A nosy Christmas auntie who remembers your promises and knits what really happened into an ugly sweater.**

![The Auntie Tinsel page: Auntie in her armchair by the fire, with an ugly Christmas sweater above it](docs/landing.png)

**[Watch the 43-second video](https://x.com/KareemAkram71/status/2137992988169232461)** · **[Run her on your computer](#2-run-the-practice-version-on-your-computer)** · **[Put your own copy online](#3-put-your-own-copy-online)**

> Auntie was made for Hack-mas 2026 and was online during the contest. While the judging lasts (early January 2027), you can try the **[temporary demo](https://auntie-tinsel-promise-tracker.replit.app)**. It will be switched off after that, so if it doesn't open, use the video or run your own copy.

## What is this?

We all say things like "I'll go for a run tomorrow" and then forget. Auntie Tinsel doesn't forget.

1. **You tell her a promise**, out loud or by typing.
2. **She starts a row** on your Christmas sweater.
3. **Later, you tell her what happened.** She is nosy, so she wants the truth.
4. **She knits the answer:**

| What you did | What she knits |
|---|---|
| Kept your promise | A lovely, neat row |
| Broke it | Neon stripes and googly eyes |
| Put it off | A grey row with a loose thread |
| Broke the same promise again | A row that says **AGAIN** |

Five promises fill one sweater. Then she gives it a name and starts a new one. There are six designs, and all of them are ugly on purpose.

![The six ugly sweater designs](docs/six-designs.png)

She also remembers your excuses. If you blame the wind twice, she will notice.

## More things she does

**Repeat** is on the main screen. The rest is under **Settings and extras**:

- **Hands-free talking.** Tap the ball of yarn once and just talk. She hears when you stop, answers and listens again. Ask "What have I promised?" or "What does my sweater look like?", and say "Goodbye, Auntie" to finish.
- **Repeating promises.** Say "I'll go to the gym every Monday", or press **Repeat** on a promise.
- **Reminders.** A notification when a promise is due. It never shows what the promise was.
- **Your sweater on another device.** Make a key and open the same sweater on your phone, or share it with family and fill it together.
- **Her Christmas letter,** the **excuse museum**, and a second opinion from her friend **Marjorie**.
- **A sweater film.** A short clip of your rows being knitted, without your promises.
- **Other seasons.** Ramadan, summer and birthday patterns.

## Three ways to use her

| | What you need | Can she hear and speak? |
|---|---|---|
| **1. The temporary demo** (only while the judging lasts) | A browser | Yes |
| **2. On your computer** (practice version) | One free program, about 5 minutes | No, you type and read |
| **3. Your own online copy** | Three accounts, and some usage may cost money | Yes |

### 1. Try the temporary demo

This is a backup copy on Replit. It will be switched off after the contest, and sweaters made there won't be kept. If it's gone, go to [part 2](#2-run-the-practice-version-on-your-computer).

1. Open **[Auntie's page](https://auntie-tinsel-promise-tracker.replit.app)**.
2. Press **Meet Auntie**. You get your own private sweater.
3. Tap the ball of yarn once, allow the microphone, and just talk. Or type, if you prefer.
4. Say: *"I'll call my brother and go for a run tomorrow."*
5. Tell her how it went: *"I called my brother"*, or *"I didn't go for a run, it was too windy."*

Come back in the same browser and she will still know you. If you clear your cookies or use another browser, you start a new sweater.

Not ready to talk? Press **Watch her in action** to see a made-up week.

### 2. Run the practice version on your computer

This version is free and needs no accounts. Her answers are simple ready-made lines, not real AI, and she has no voice. It's good for looking around and for changing the code.

**Step 1. Install Node.js.** Download the version marked **LTS** from [nodejs.org](https://nodejs.org) and install it with the normal options. Node.js is the program that runs Auntie. You need version 20 or newer.

**Step 2. Download this project.** At the top of this GitHub page, press the green **Code** button, then **Download ZIP**. Unzip the file.

**Step 3. Open a terminal in the project folder.** It's the folder that has `server.js` inside.

- **Windows:** open the folder, click the address bar at the top, type `powershell` and press Enter.
- **Mac:** open the Terminal app, type `cd` and a space, drag the folder into the window and press Enter.

**Step 4. Start her.** Copy the line for your computer, paste it and press Enter.

Windows (PowerShell):

```powershell
$env:MOCK="1"; $env:PASSCODE="cocoa"; $env:DATA_DIR=".\.mock-data"; node server.js
```

Mac or Linux:

```bash
npm run mock
```

You should see `Auntie Tinsel is up on port 8080 (mock mode)`. Windows may ask about network access. You can press Cancel, because she still works on your own computer.

**Step 5. Open <http://localhost:8080>** in your browser and press **Meet Auntie**. Type one promise at a time, for example:

- `I'll go for a run tomorrow`
- then `I didn't go for a run, it was too windy`

**To stop her,** go back to the terminal and press `Ctrl + C`. **To start with an empty sweater,** stop her and delete the `.mock-data` folder.

#### If something goes wrong

| You see | Do this |
|---|---|
| `node` is not recognized, or command not found | Install Node.js, then close the terminal and open a new one |
| `Cannot find module ... server.js` | You're in the wrong folder. Repeat step 3 in the folder that has `server.js` inside |
| `EADDRINUSE` | Another program is using port 8080. Close it, or close the other terminal where Auntie is running |
| `No passcode set` | Copy the whole line from step 4 again |
| The page doesn't open | Keep the terminal open while you use her |

### 3. Put your own copy online

This gives you the real Auntie, with her voice and her brain. She runs on a Fly.io **Sprite**, a small computer on the internet that sleeps when nobody needs it. You need accounts with:

- [Fly.io](https://fly.io), where she lives
- [Deepgram](https://deepgram.com), her ears and her voice
- [OpenRouter](https://openrouter.ai), her brain

Some usage may cost money, so set a low spending limit first. Then follow **[SETUP.md](SETUP.md)** step by step.

The real version only works on a Sprite, because the Sprite passes her messages to Deepgram and OpenRouter without keeping your secret keys on it.

## Is it private?

- Every visitor gets a separate sweater. Other visitors can't see yours.
- Your promises are saved on the computer that runs Auntie. In the temporary demo, that is a server I rent on Replit. In your own copy, it's your Sprite. In the practice version, it's your own computer.
- Online, your voice goes to Deepgram and your words go to OpenRouter, so she can understand and answer you.
- She takes your word for it. When you say you kept a promise, she sometimes asks one question about it, and writes your answer down as "self-reported". She doesn't check it.
- The picture you can share shows your sweater, never the words of your promises.

She's a fun project, so please don't tell her real secrets.

## For developers

```
your voice -> web page -> Sprite (Node server, no npm packages)
                            |- Deepgram:       speech to text, and her voice
                            |- OpenRouter:     her brain (Claude Haiku 5.5)
                            |- the disk:       promises, excuses, sweaters
          scheduled run  -> nag.js -> a voicemail when a promise is due
```

- **The AI only suggests.** Code in `lib/store.js` checks every change before it is saved.
- **No API keys in the code or on the Sprite.** Fly.io's connectors add them on the way out.
- **The sweater is drawn by code** as an SVG picture, not made by an image AI.
- **She asks when she isn't sure** what you said, and saves nothing until you answer.

| Where | What it does |
|---|---|
| `server.js` | The web server |
| `lib/auntie.js` | What she says and understands |
| `lib/store.js` | Her memory |
| `lib/checkin.js` | What counts as "I did it", and when she asks more |
| `lib/sweater.js`, `lib/designs.js` | The knitting |
| `public/` | The web page |
| `test/` | Automatic tests. Run them with `npm test` |

[How she could check promises one day](docs/VERIFICATION.md)

## Why was it made?

I built it for **Hack-mas 2026**, a Christmas hackathon by Fly.io. A hackathon is a short contest where people build something new in a few days. The task was to make a personal AI agent that lives on a Sprite, and there was a prize for the ugliest sweater. I took that seriously.

I designed and wrote it with the help of Claude, an AI assistant, which the rules allow.

## License

MIT, so you can use it, change it and share it. The fonts have their own licenses in [docs/FONT-LICENSES.txt](docs/FONT-LICENSES.txt).

Made by [Kareem Akram](https://github.com/kareemakram8).
