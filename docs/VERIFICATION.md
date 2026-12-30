# How Auntie could check a promise

## Today: she takes your word

Nothing in this app checks what happened in real life. Deepgram turns speech into text. OpenRouter helps her understand it. Neither knows whether you went for a run. So every finished promise is stored as **self-reported**, even when the follow-up answer is long and convincing.

| Level | Meaning | Used today |
|---|---|---|
| Self-reported | You said so | Yes, always |
| Evidence-supported | You chose to add something that fits, such as a photo or a reading log | No |
| Externally verified | A trusted service recorded that exact thing | No |

`classify()` in `lib/checkin.js` is the only place that picks a level. Nothing in the app hands it a source yet, and neither the AI nor the web page can set one.

## Recommended order, if this is built later

| Source | What it can honestly say | What it can't say | Level |
|---|---|---|---|
| **Fitness service** (Strava first) | An activity of this type and length was recorded that day | Who wore the watch. Entries typed in by hand don't count | Externally verified for a recorded activity, otherwise evidence-supported |
| **Reading or study log** (an export file you choose) | You logged pages or minutes | That you read them | Evidence-supported |
| **Calendar** (read-only) | An event was planned | That you went | Nothing on its own. Use it for better reminders, not proof |

Start with one fitness service. It is the only one of the three that records the activity itself. Apple Health has no web interface, so it would need an iPhone app. Check each service's current rules on storing data and on sending it to an AI before building.

## Rules to keep

1. **Off until asked.** Each person connects their own service and can disconnect it in one tap. Promises work the same without it.
2. **Read-only, smallest permission.** Activity type, start time and length. No routes, heart rate or location.
3. **Keep the result, not the data.** Store the level, the service name and the time. Delete the rest after matching.
4. **Code decides, not the AI.** Type, day and length must match in ordinary code. If two things could match, she asks.
5. **Finding nothing means nothing.** A missing record never marks a promise broken and never makes her accuse anyone. Watches run out of battery.
6. **Say where it came from.** "Recorded by Strava", never just "verified".
7. **Private stays private.** Nothing from a service goes to the AI, the share picture or a shared family sweater unless the person agrees.
8. **Keys stay off the Sprite's disk where possible.** Personal sign-ins need encrypted storage per person. The connectors used today hold one key for the whole app, so they don't cover this.

## What would change in the code

- A new file per service that returns `{ kind: 'service', trusted, confirms }`.
- `checkIn()` in `lib/store.js` would pass that to `classify()` in place of nothing.
- The promise's story already shows whichever level is stored.
