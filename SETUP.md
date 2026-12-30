# Setting up Auntie Tinsel

Keys go only into the Fly.io dashboard, never into this repo or a chat.

## 1. Create the Sprite (on your computer)

Install flyctl 0.5.34 or newer, then:

```
fly auth login
fly sprites create auntie-tinsel
```

## 2. Add the connectors (Fly.io dashboard)

Go to Sprites > Connectors > Add connector.

1. **Deepgram:** paste a project key from console.deepgram.com.
2. **OpenRouter:** paste your own key, or enable Fly's managed option if you see it. Set a low credit limit on the key.
3. For each one, turn off "Allow all sprites" and allow only `auntie-tinsel`.

## 3. Install her (inside the Sprite)

Open a shell with `fly sprites console -s auntie-tinsel`, then:

```
git clone https://github.com/kareemakram8/auntie-tinsel-promise-tracker.git
cd auntie-tinsel-promise-tracker
bash setup.sh
```

If the console gives you trouble, run it from your computer instead, with no questions asked:

```
fly sprites exec -s auntie-tinsel -- bash -l /home/sprite/auntie-tinsel-promise-tracker/setup.sh --auto
fly sprites exec -s auntie-tinsel -- bash -l /home/sprite/auntie-tinsel-promise-tracker/setup.sh --passcode
```

The second command shows the passcode it made.

Setup makes one small real call to each service, then starts her. Demo mode only adds notes to the log about why she asked you to repeat something.

Logs: `tail -n 50 /.sprite/logs/services/auntie.log`

## 4. Open her page (on your computer)

```
fly sprites config update -s auntie-tinsel --url-auth public --public-service auntie
fly sprites info -s auntie-tinsel
```

If those options differ in your flyctl version, run `fly sprites config update --help`, or make the `auntie` service public in the dashboard. To open your own sweater, add `#owner` to the end of the address and type your passcode. Visitors press Meet Auntie and get their own. The microphone needs the https address.

## 5. Schedule the nagging (on your computer)

Setup prints the exact command to put after `--`. For 6:07 pm in Cairo every day:

```
fly sprites automations create auntie-tinsel nag \
  --cron '7 18 * * *' --timezone Africa/Cairo \
  --exec --after sleep_if_woken --timeout 5m \
  -- PATH-TO-NODE /home/sprite/auntie-tinsel-promise-tracker/nag.js
```

The same schedule sends reminders to visitors who asked for them. Without it, nobody gets a notification. Visitors' check-ins use ready-made lines, so they use no AI.

## Updating

Inside the Sprite: `git pull && sprite-env services restart auntie`

## Rehearse and record

Open "Settings and extras" and choose "Practise on a spare sweater". It has its own memory and calendar, so your real promises are safe. "Watch a made-up week" plays a fixed story with no AI, and needs no passcode.

## Check how well she hears

"Test her hearing" in "Settings and extras" uses your own voice. The script below uses computer voices.

Inside the Sprite: `node voice-check.js`. It tests four accents, three speeds and two noise levels and checks what she would write down, with about 90 small Deepgram calls and 40 model calls. It doesn't touch your promises.

## Check how the real AI behaves

Inside the Sprite: `node agent-check.js`. It runs 24 conversations with the real model in a throwaway memory, with about 30 small paid calls.

## Settings

Edit `~/.auntie-tinsel/config.json` in the Sprite, then restart: `model`, `voice`, `timezone`, `dailyLimit` (your turns per day, default 200), `guests` (`"0"` closes the door to visitors), `guestDaily` (turns per visitor per day, default 40), `guestTotal` (turns for all visitors per day, default 400), `demo`.
